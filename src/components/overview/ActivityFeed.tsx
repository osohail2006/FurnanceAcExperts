"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Activity, ActivityKind } from "@/types";

const ICON: Record<ActivityKind, string> = {
  job: "M5 12.5l4 4 10-10",
  money: "M12 3.5v17M16.5 7.5c0-1.7-2-3-4.5-3s-4.5 1.3-4.5 3.2c0 4.3 9 2.3 9 6.6 0 1.9-2 3.2-4.5 3.2s-4.5-1.3-4.5-3",
  customer: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0",
  appointment: "M5 6h14v14H5zM5 10h14M9 4v4M15 4v4",
  unit: "M12 3 4 7.5v9L12 21l8-4.5v-9L12 3ZM4 7.5 12 12l8-4.5M12 12v9",
};
const FILTERS: { label: string; kinds: ActivityKind[]; money?: boolean }[] = [
  { label: "All", kinds: ["job", "money", "customer", "appointment", "unit"] },
  { label: "Jobs", kinds: ["job", "appointment"] },
  { label: "Money", kinds: ["money"], money: true },
  { label: "Customers", kinds: ["customer"] },
  { label: "Stock", kinds: ["unit"] },
];

function relative(at: string, now: number) {
  const min = Math.max(0, Math.round((now - Date.parse(at)) / 60000));
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
function dayLabel(at: string, now: number) {
  const day = (t: number) => new Date(t).toDateString();
  if (day(Date.parse(at)) === day(now)) return "Today";
  if (day(Date.parse(at)) === day(now - 86400000)) return "Yesterday";
  return "Earlier";
}

/** Who did what, newest first. Times are worked out in the browser, so they tick and use this device's day. */
export default function ActivityFeed({ items, withMoney, serverNow, full }: { items: Activity[]; withMoney: boolean; serverNow: number; full?: boolean }) {
  const [now, setNow] = useState(serverNow);
  const [mounted, setMounted] = useState(false);
  const [filter, setFilter] = useState(0);
  useEffect(() => {
    setMounted(true);
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(t);
  }, []);

  const filters = FILTERS.filter((f) => withMoney || !f.money);
  const shown = useMemo(() => items.filter((a) => filters[filter].kinds.includes(a.kind)), [items, filter, filters]);

  return (
    <div className="cd activity">
      <div className="cd-head">
        <h3>Activity</h3>
        <div className="chips" role="tablist" aria-label="Show">
          {filters.map((f, i) => (
            <button key={f.label} type="button" role="tab" aria-selected={i === filter} className={`chip-s${i === filter ? " on" : ""}`} onClick={() => setFilter(i)}>{f.label}</button>
          ))}
        </div>
      </div>
      {!mounted ? (
        <div className="act-skeleton" aria-hidden="true">{[0, 1, 2, 3].map((i) => <div key={i} className="sk" />)}</div>
      ) : shown.length === 0 ? (
        <p className="act-empty">Nothing here yet. Changes people make will show up as they happen.</p>
      ) : (
        <ol className="act-list" key={filter}>
          {shown.map((a, i) => {
            const label = dayLabel(a.at, now);
            const fresh = now - Date.parse(a.at) < 5 * 60000;
            const body = (
              <>
                <span className={`act-ico k-${a.kind}`} aria-hidden="true"><svg viewBox="0 0 24 24"><path d={ICON[a.kind]} /></svg>{fresh && <i className="act-new" />}</span>
                <span className="act-text"><b>{a.by}</b> {a.text}</span>
                <time className="act-time" dateTime={a.at} title={new Date(a.at).toLocaleString()}>{relative(a.at, now)}</time>
              </>
            );
            return (
              <li key={a.id} style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}>
                {(i === 0 || dayLabel(shown[i - 1].at, now) !== label) && <p className="act-day">{label}</p>}
                {a.href ? <Link className="act-row" href={a.href}>{body}</Link> : <div className="act-row">{body}</div>}
              </li>
            );
          })}
        </ol>
      )}
      {!full && <p className="table-foot"><Link className="link" href="/activity">View all activity →</Link></p>}
    </div>
  );
}
