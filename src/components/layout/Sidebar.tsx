"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/actions/auth";
import { NavWatch } from "@/components/layout/BackButton";
import Logo from "@/components/layout/Logo";
import NavIcon from "@/components/layout/NavIcon";
import TabBar from "@/components/layout/TabBar";
import { useReviewCount } from "@/components/calls/LiveCalls";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { nav, quickAdd } from "@/config/nav";
import { can, roleLabel } from "@/lib/permissions";
import type { SessionUser } from "@/types";

export default function Sidebar({ user, review }: { user: SessionUser; review: number }) {
  const path = usePathname();
  const count = useReviewCount(review);
  // The "+ New" menu closes on every page change, on Escape and on a click elsewhere.
  const [open, setOpen] = useState(false);
  const fresh = useRef<HTMLDivElement>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const onDown = (e: PointerEvent) => { if (!fresh.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("pointerdown", onDown); };
  }, [open]);

  // Collapsed ("mini") sidebar: icons only. Kept in this browser; the inline script in app/layout.tsx applies it before paint.
  const [mini, setMini] = useState(false);
  useEffect(() => setMini(document.documentElement.dataset.sb === "mini"), []);
  const toggleMini = () => {
    const next = !mini;
    setMini(next);
    if (next) document.documentElement.dataset.sb = "mini"; else delete document.documentElement.dataset.sb;
    try { localStorage.setItem("sidebar", next ? "mini" : "full"); } catch {}
  };

  return (
    <>
    <aside className="sb">
      <NavWatch />
      <button type="button" className="sb-collapse" onClick={toggleMini} aria-label={mini ? "Expand the sidebar" : "Collapse the sidebar"} title={mini ? "Expand" : "Collapse"} aria-expanded={!mini}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <Link href="/" className="sb-logo" aria-label="Furnace & AC Experts, overview"><Logo /></Link>
      <Link href="/search" className="sb-find" aria-label="Search everything"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM16 16l4.5 4.5" /></svg></Link>
      <div className="sb-new" ref={fresh}>
        <button type="button" className="btn accent" aria-expanded={open} aria-label="Add something new" title={mini ? "New" : undefined} onClick={() => setOpen(!open)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg><span className="nv-label">New</span>
        </button>
        {open && (
          <div className="sb-pop">
            {quickAdd.filter((q) => can(user.role, q.needs)).map((q) => (
              <Link key={q.href} href={q.href} onClick={() => setOpen(false)}><span className={`tint t-${q.tint}`}><NavIcon href={q.icon} /></span><span><b>{q.label}</b><small>{q.note}</small></span></Link>
            ))}
          </div>
        )}
      </div>
      <nav className="sb-nav" id="main-menu">
        {nav.filter((n) => can(user.role, n.needs)).map((n) => {
          const on = n.href === "/" ? path === "/" : path.startsWith(n.href);
          return <Link key={n.href} href={n.href} className={`nv${on ? " on" : ""}`} aria-current={on ? "page" : undefined} title={mini ? n.label : undefined}><NavIcon href={n.href} /><span className="nv-label">{n.label}</span>{n.href === "/leads" && count > 0 && <b className="badge" title={`${count} to sort`}>{count}</b>}</Link>;
        })}
      </nav>
      <div className="sb-theme"><ThemeToggle /></div>
      <div className="sb-user">
        <Link href="/account" className="sb-me" title="Your account and password">
          <i aria-hidden="true">{user.name.trim().charAt(0).toUpperCase()}</i>
          <span><b>{user.name}</b><span>{roleLabel[user.role]}</span></span>
        </Link>
        <form action={logout}><button className="sb-out" title="Log out" aria-label="Log out"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" /></svg><span>Log out</span></button></form>
      </div>
    </aside>
    <TabBar user={user} review={review} />
    </>
  );
}
