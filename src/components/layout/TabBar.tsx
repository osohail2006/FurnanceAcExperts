"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { logout } from "@/actions/auth";
import { useReviewCount } from "@/components/calls/LiveCalls";
import NavIcon from "@/components/layout/NavIcon";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { nav, quickAdd } from "@/config/nav";
import { can, roleLabel } from "@/lib/permissions";
import type { SessionUser } from "@/types";

const TABS = [["/", "Overview"], ["/leads", "Calls"], ["add", "New"], ["/appointments", "Schedule"], ["more", "More"]] as const;

/** Phones and tablets: the pages used most under the thumb, a + for anything new, and everything else in a sheet. */
export default function TabBar({ user, review }: { user: SessionUser; review: number }) {
  const path = usePathname();
  const [sheet, setSheet] = useState<"add" | "more" | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const count = useReviewCount(review);
  useEffect(() => setSheet(null), [path]);
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSheet(null); };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    box.current?.focus();
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [sheet]);
  const is = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const inTabs = TABS.some(([h]) => h.startsWith("/") && is(h));

  return (
    <>
      {sheet && (
        <div className="sheet-wrap">
          <div className="sheet-shade" onClick={() => setSheet(null)} />
          <div className="sheet-box" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={sheet === "add" ? "Add something new" : "Menu"}>
            <i className="sheet-grip" aria-hidden="true" />
            {sheet === "add" ? (
              <>
                <h2>What&apos;s new?</h2>
                <div className="sheet-list">
                  {quickAdd.filter((q) => can(user.role, q.needs)).map((q) => (
                    <Link key={q.href} href={q.href} onClick={() => setSheet(null)}><span className={`tint t-${q.tint}`}><NavIcon href={q.icon} /></span><span><b>{q.label}</b><small>{q.note}</small></span></Link>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="sheet-grid">
                  {nav.filter((n) => can(user.role, n.needs)).map((n) => (
                    <Link key={n.href} href={n.href} className={is(n.href) ? "on" : undefined} onClick={() => setSheet(null)}><NavIcon href={n.href} /><span>{n.label}</span></Link>
                  ))}
                </div>
                <div className="sheet-user">
                  <Link href="/account" onClick={() => setSheet(null)}><span className="avatar">{user.name.trim().charAt(0).toUpperCase()}</span><span><b>{user.name}</b><small>{roleLabel[user.role]} · password</small></span></Link>
                  <ThemeToggle />
                  <form action={logout}><button className="btn ghost sm">Log out</button></form>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      <nav className="tabs" aria-label="Main">
        {TABS.map(([href, label]) => {
          if (href === "add") return <button key={href} type="button" className={`tab-add${sheet === "add" ? " on" : ""}`} aria-label="Add something new" aria-expanded={sheet === "add"} onClick={() => setSheet(sheet === "add" ? null : "add")}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>;
          if (href === "more") return <button key={href} type="button" className={sheet === "more" || (!sheet && !inTabs) ? "on" : undefined} aria-expanded={sheet === "more"} onClick={() => setSheet(sheet === "more" ? null : "more")}><svg className="nv-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg><span>{label}</span></button>;
          return <Link key={href} href={href} className={!sheet && is(href) ? "on" : undefined} aria-current={is(href) ? "page" : undefined} onClick={() => setSheet(null)}><NavIcon href={href} /><span>{label}</span>{href === "/leads" && count > 0 && <b className="badge">{count}</b>}</Link>;
        })}
      </nav>
    </>
  );
}
