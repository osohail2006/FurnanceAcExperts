"use client";
import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { formatDay, formatTime } from "@/lib/dates";
import { toneFor } from "@/lib/status";
import { visitOf } from "@/components/appointments/visit";
import { visitMessage, whatsappUrl } from "@/lib/whatsapp";
import { WhatsAppIcon } from "@/components/ui/SendWhatsApp";

export type Visit = {
  id: string; start: string; minutes: number; status: string; service: string; jobId: string | null;
  customer: string; phone: string; address: string; technician: string; techPhone: string; notes: string;
};

/** This device's clock as "YYYY-MM-DDTHH:mm", the same form appointments use. */
function localNow() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
/** Minutes from a to b, both "YYYY-MM-DDTHH:mm" (no time zone shifts). */
const minutes = (a: string, b: string) => {
  const t = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +s.slice(11, 13), +s.slice(14, 16));
  return Math.round((t(b) - t(a)) / 60000);
};
const endOf = (v: Visit) => {
  const total = +v.start.slice(11, 13) * 60 + +v.start.slice(14, 16) + v.minutes;
  return `${v.start.slice(0, 11)}${String(Math.min(Math.floor(total / 60), 23)).padStart(2, "0")}:${String(total >= 1440 ? 59 : total % 60).padStart(2, "0")}`;
};
const inTime = (m: number) => (m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);
const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const maps = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

function Row({ v, state, note, delay }: { v: Visit; state?: "past" | "live" | "next"; note?: string; delay: number }) {
  return (
    <li className={`visit${state ? ` ${state}` : ""}`} style={{ animationDelay: `${delay}ms` }}>
      <time className="visit-time">{formatTime(v.start)}</time>
      <span className={`visit-dot tone-${toneFor(v.status)}`} title={v.status} aria-label={v.status} />
      <div className="visit-main">
        <b>{v.customer}</b>
        <span>{v.service}{note && <em className="visit-note">{note}</em>}</span>
      </div>
      <span className="visit-tech" title={v.technician}>{initials(v.technician)}</span>
      <div className="visit-actions">
        {v.jobId ? <Link href={`/jobs/${v.jobId}`} title="Open the job">Job</Link> : <Link href={`/jobs/new?appointment=${v.id}`} title="Create a job from this visit">+ Job</Link>}
        {v.phone && <a href={`tel:${v.phone}`} title={`Call ${v.phone}`} aria-label={`Call ${v.customer}`}><svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg></a>}
        {v.address && <a href={maps(v.address)} target="_blank" rel="noreferrer" title={`Open ${v.address} in Maps`} aria-label="Open in Maps"><svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" /></svg></a>}
        <a href={whatsappUrl(v.techPhone, visitMessage(v.technician, visitOf(v)))} target="_blank" rel="noreferrer" title={`Send to ${v.technician} on WhatsApp`} aria-label={`Send to ${v.technician} on WhatsApp`}><WhatsAppIcon /></a>
      </div>
    </li>
  );
}

/** Today's visits with a live "now" line between done and coming, the next visit counting down, tomorrow folded away. */
export default function TodaySchedule({ today, todayVisits, tomorrowVisits, nextLater }: { today: string; todayVisits: Visit[]; tomorrowVisits: Visit[]; nextLater: Visit | null }) {
  const [now, setNow] = useState<string | null>(null);
  const [showTomorrow, setShowTomorrow] = useState(false);
  useEffect(() => {
    setNow(localNow());
    const t = window.setInterval(() => setNow(localNow()), 30000);
    return () => window.clearInterval(t);
  }, []);

  // Only draw "now" when this device's date is the business's today.
  const clock = now && now.startsWith(today) ? now : null;
  const nextIndex = clock ? todayVisits.findIndex((v) => v.start > clock && v.status !== "Completed") : -1;
  const lineAt = clock ? todayVisits.findIndex((v) => endOf(v) > clock && v.status !== "Completed") : -1;
  const techs = new Set(todayVisits.filter((v) => v.status !== "Completed").map((v) => v.technician)).size;
  const allDone = clock !== null && todayVisits.length > 0 && lineAt === -1;

  return (
    <div className="cd schedule">
      <div className="cd-head">
        <h3>Today&apos;s schedule</h3>
        <Link className="link" href="/appointments">All appointments →</Link>
      </div>
      <p className="schedule-sum">
        {todayVisits.length ? (
          <><b>{todayVisits.length} {todayVisits.length === 1 ? "visit" : "visits"}</b> · {techs} {techs === 1 ? "technician" : "technicians"} out · first at {formatTime(todayVisits[0].start)}</>
        ) : "No visits booked for today."}
      </p>

      {todayVisits.length > 0 && (
        <ol className="visits">
          {todayVisits.map((v, i) => {
            let state: "past" | "live" | "next" | undefined;
            let note: string | undefined;
            if (clock) {
              if (v.status === "Completed" || endOf(v) <= clock) state = "past";
              else if (v.start <= clock) { state = "live"; note = "On site now"; }
              else if (i === nextIndex) { state = "next"; note = inTime(minutes(clock, v.start)); }
            }
            return (
              <Fragment key={v.id}>
                {i === lineAt && clock && !(state === "live") && <li className="now-line" aria-label={`Now, ${formatTime(clock)}`}><span>Now · {formatTime(clock)}</span></li>}
                <Row v={v} state={state} note={note} delay={i * 50} />
              </Fragment>
            );
          })}
          {allDone && clock && <li className="now-line done"><span>All done for today · {formatTime(clock)}</span></li>}
        </ol>
      )}

      {todayVisits.length === 0 && nextLater === null && tomorrowVisits.length === 0 && (
        <div className="calm">
          <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="22" /><path d="M32 18v14l9 6" /></svg>
          <p>A quiet day. Nothing booked for today or tomorrow.</p>
          <Link className="btn sm ghost" href="/appointments/new">Book an appointment</Link>
        </div>
      )}
      {todayVisits.length === 0 && tomorrowVisits.length === 0 && nextLater && (
        <p className="schedule-next">Next visit: <b>{nextLater.customer}</b>, {nextLater.service} · {formatDay(nextLater.start.slice(0, 10))} at {formatTime(nextLater.start)}</p>
      )}

      {tomorrowVisits.length > 0 && (
        <div className={`tomorrow${showTomorrow ? " open" : ""}`}>
          <button type="button" className="tomorrow-btn" aria-expanded={showTomorrow} onClick={() => setShowTomorrow(!showTomorrow)}>
            <span><b>Tomorrow</b> · {tomorrowVisits.length} {tomorrowVisits.length === 1 ? "visit" : "visits"}, first at {formatTime(tomorrowVisits[0].start)}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div className="tomorrow-body"><div><ol className="visits">{tomorrowVisits.map((v, i) => <Row key={v.id} v={v} delay={i * 40} />)}</ol></div></div>
        </div>
      )}
    </div>
  );
}
