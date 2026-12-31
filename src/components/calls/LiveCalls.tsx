"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { stepDemoCall } from "@/actions/calls";
import { SHOWN_EVENT, watchForToast } from "@/components/ui/Toaster";
import { callerName, showPhone } from "@/lib/callers";
import { formatDate, formatDateTime } from "@/lib/dates";
import { money } from "@/lib/format";
import type { LiveCaller } from "@/server/data/calls";

type Answer = { calls: LiveCaller[]; review: number; stale: boolean; waiting: number };
/** How often an open, visible page asks: quickly while calls can pop up, slowly otherwise. */
const FAST_MS = 4000, SLOW_MS = 25000;
export const REVIEW_EVENT = "calls:review";

/** Calls waiting to be sorted, for the badges in the menu. Starts with the server's number, then follows the live one. */
export function useReviewCount(initial: number) {
  const [n, setN] = useState(initial);
  useEffect(() => setN(initial), [initial]);
  useEffect(() => {
    const on = (e: Event) => setN((e as CustomEvent<number>).detail);
    window.addEventListener(REVIEW_EVENT, on);
    return () => window.removeEventListener(REVIEW_EVENT, on);
  }, []);
  return n;
}

/**
 * Runs quietly on every page: shows a pop-up while a phone rings, keeps the "to sort" badge right, reads new calls
 * now and then, and sends waiting invoices to QuickBooks.
 */
export default function LiveCalls({ live, demo, review }: { live: boolean; demo: boolean; review: number }) {
  const [calls, setCalls] = useState<LiveCaller[]>([]);
  const [closed, setClosed] = useState<string[]>([]);
  const router = useRouter();
  const path = usePathname();
  const seen = useRef(review);
  const busy = useRef({ ask: false, sync: false, send: false });
  useEffect(() => { seen.current = review; }, [review]);

  const ask = useCallback(async () => {
    if (busy.current.ask || document.hidden || !navigator.onLine) return;
    busy.current.ask = true;
    try {
      const res = await fetch("/api/live", { cache: "no-store" });
      if (!res.ok) return;
      const a = (await res.json()) as Answer;
      setCalls(a.calls);
      window.dispatchEvent(new CustomEvent(REVIEW_EVENT, { detail: a.review }));
      if (a.review !== seen.current) {
        seen.current = a.review;
        router.refresh();
      }
      if (a.stale && !busy.current.sync) {
        busy.current.sync = true;
        fetch("/api/calls/sync", { method: "POST" }).then((r) => r.json()).then((r: { added?: number }) => { if (r.added) router.refresh(); }).catch(() => {}).finally(() => { busy.current.sync = false; });
      }
      if (a.waiting && !busy.current.send) {
        busy.current.send = true;
        (async () => {
          for (let i = 0; i < 100; i++) {
            const r = (await (await fetch("/api/quickbooks/send", { method: "POST" })).json()) as { sent?: unknown };
            if (!r.sent) break;
            router.refresh();
          }
        })().catch(() => {}).finally(() => { busy.current.send = false; });
      }
    } catch {
      // Offline or restarting: the next round tries again.
    } finally {
      busy.current.ask = false;
    }
  }, [router]);

  useEffect(() => {
    ask();
    const t = window.setInterval(ask, live ? FAST_MS : SLOW_MS);
    const now = () => ask();
    document.addEventListener("visibilitychange", now);
    window.addEventListener(SHOWN_EVENT, now); // something was just saved
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", now);
      window.removeEventListener(SHOWN_EVENT, now);
    };
  }, [ask, live, path]);

  const shown = calls.filter((c) => !closed.includes(c.sessionId)).slice(0, 2);
  if (!shown.length) return null;
  return (
    <section className="ring-stack" aria-label="Phone calls" aria-live="assertive">
      {shown.map((c) => <Ring key={c.sessionId} call={c} demo={demo} onClose={() => setClosed((x) => [...x, c.sessionId])} />)}
    </section>
  );
}

function Ring({ call: c, demo, onClose }: { call: LiveCaller; demo: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const step = async (what: "answer" | "miss" | "end") => {
    setBusy(true);
    watchForToast();
    try { await stepDemoCall(c.sessionId, what); } finally { setBusy(false); }
    if (what !== "answer") onClose();
  };
  const guess = callerName(c.callerId);
  const name = c.customer?.name ?? (guess || (c.number ? showPhone(c.number) : "Private number"));
  const answered = c.status === "answered";
  const note = c.lead ? `/leads/${c.lead.id}` : `/leads/new?${new URLSearchParams({ phone: c.number ? showPhone(c.number) : "", name: c.customer?.name ?? guess })}`;
  return (
    <div className={`ring${answered ? " on" : ""}`} role="alertdialog" aria-label={`${answered ? "On the phone with" : "Call from"} ${name}`}>
      <div className="ring-top">
        <span className="ring-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg></span>
        <div className="ring-who">
          <small>{answered ? "On the phone" : "Incoming call"}{demo && <em>Demo</em>}</small>
          <b>{name}</b>
          <span>{c.number && name !== showPhone(c.number) ? showPhone(c.number) : ""}{c.customer ? (c.number ? " · " : "") + "customer" : " new caller"}</span>
        </div>
        <button type="button" className="toast-x" aria-label="Close" onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg></button>
      </div>
      {(c.last || c.visit || c.lead || c.customer?.address || !!c.owes) && (
        <ul className="ring-facts">
          {c.customer?.address && <li><span>Address</span><b>{c.customer.address}</b></li>}
          {c.last && <li><span>Last service</span><b>{c.last.service}, {formatDate(c.last.date)}</b></li>}
          {c.visit && <li><span>Next visit</span><b>{c.visit.service}, {formatDateTime(c.visit.start)}</b></li>}
          {c.lead && <li><span>Open lead</span><b>{c.lead.need}</b></li>}
          {!!c.owes && <li><span>Owes</span><b className="bad">{money(c.owes)}</b></li>}
        </ul>
      )}
      {demo && !answered ? (
        <div className="ring-acts">
          <button type="button" className="btn ring-yes" disabled={busy} onClick={() => step("answer")}>Answer</button>
          <button type="button" className="btn ghost" disabled={busy} onClick={() => step("miss")}>Let it ring out</button>
        </div>
      ) : (
        <div className="ring-acts">
          <Link className="btn accent" href={note} onClick={onClose}>{c.lead ? "Open the lead" : "Write it down"}</Link>
          {c.customer && <Link className="btn ghost" href={`/customers?id=${c.customer.id}`} onClick={onClose}>Customer</Link>}
          {demo && <button type="button" className="btn ghost" disabled={busy} onClick={() => step("end")}>Hang up</button>}
        </div>
      )}
      {!demo && !answered && <p className="ring-hint">Answer on your phone. This only shows who it is.</p>}
    </div>
  );
}
