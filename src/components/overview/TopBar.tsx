import Link from "next/link";
import Climate from "@/components/welcome/Climate";
import SearchBox from "@/components/overview/SearchBox";

export type Alert = { text: string; href: string };

/**
 * Page heading with search and alerts. `eyebrow` sits above the big title (e.g. "OVERVIEW · SATURDAY, DECEMBER 27"),
 * `subtitle` under it; `highlights` are a few short facts shown as chips.
 */
export default function TopBar({ title, eyebrow, subtitle, highlights = [], alerts = [], query, climate }: { climate?: "heating" | "cooling"; title: string; eyebrow?: string; subtitle?: string; highlights?: string[]; alerts?: Alert[]; query?: string }) {
  return (
    <div className={`topbar${climate ? ` hero ${climate}` : ""}`}>
      {climate && (
        <div className="hero-art" aria-hidden="true">
          <Climate />
          <svg className="hero-air" viewBox="0 0 400 120" preserveAspectRatio="none"><path d="M0 30c60-26 90 22 160-2s110 16 240-6M0 62c60-26 90 22 160-2s110 16 240-6M0 94c60-26 90 22 160-2s110 16 240-6" /></svg>
          <svg className="hero-fan" viewBox="0 0 200 200"><circle cx="100" cy="100" r="74" /><g><path d="M100 100c-6-20-2-46 18-62 14 18 10 46-18 62Z" /><path d="M100 100c-6-20-2-46 18-62 14 18 10 46-18 62Z" transform="rotate(120 100 100)" /><path d="M100 100c-6-20-2-46 18-62 14 18 10 46-18 62Z" transform="rotate(240 100 100)" /></g></svg>
        </div>
      )}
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
