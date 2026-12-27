import Link from "next/link";
import SearchBox from "@/components/overview/SearchBox";

export type Alert = { text: string; href: string };

/**
 * Page heading with search and alerts. `eyebrow` sits above the big title (e.g. "OVERVIEW · SATURDAY, DECEMBER 27"),
 * `subtitle` under it; `highlights` are a few short facts shown as chips.
 */
export default function TopBar({ title, eyebrow, subtitle, highlights = [], alerts = [], query }: { title: string; eyebrow?: string; subtitle?: string; highlights?: string[]; alerts?: Alert[]; query?: string }) {
  return (
    <div className="topbar">
      <div className="tb-head">
        {eyebrow && <span className="tb-eyebrow">{eyebrow}</span>}
        <h1 className="tb-title">{title}</h1>
        {(subtitle || highlights.length > 0) && (
          <div className="tb-line">
            {subtitle && <p className="tb-sub">{subtitle}</p>}
            {highlights.length > 0 && (
              <div className="tb-facts">{highlights.map((h, i) => <span key={h} style={{ animationDelay: `${200 + i * 70}ms` }}>{h}</span>)}</div>
            )}
          </div>
        )}
      </div>
      <div className="topbar-right">
        <SearchBox defaultValue={query} />
        <details className="alerts">
          <summary className="bell" aria-label={`Notifications (${alerts.length})`}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a5 5 0 0 0-5 5v4l-2 2v1h14v-1l-2-2V9a5 5 0 0 0-5-5ZM10 19a2 2 0 0 0 4 0" /></svg>
            {alerts.length > 0 && <i>{alerts.length}</i>}
          </summary>
          <div className="alerts-list">
            {alerts.map((a) => <Link key={a.text} href={a.href}>{a.text}</Link>)}
            {alerts.length === 0 && <p>Nothing needs attention.</p>}
          </div>
        </details>
      </div>
    </div>
  );
}
