"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/actions/auth";
import { NavWatch } from "@/components/layout/BackButton";
import Logo from "@/components/layout/Logo";
import NavIcon from "@/components/layout/NavIcon";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { nav } from "@/config/nav";
import { can, roleLabel } from "@/lib/permissions";
import type { SessionUser } from "@/types";

export default function Sidebar({ user }: { user: SessionUser }) {
  const path = usePathname();
  const navRef = useRef<HTMLElement>(null);
  // On small screens the menu is one sideways-scrolling row: bring the current page's tab into view.
  useEffect(() => {
    const nav = navRef.current;
    const on = nav?.querySelector<HTMLElement>(".nv.on");
    if (!nav || !on || nav.scrollWidth <= nav.clientWidth) return;
    const a = nav.getBoundingClientRect(), b = on.getBoundingClientRect();
    nav.scrollBy({ left: b.left - a.left - (a.width - b.width) / 2, behavior: "smooth" });
  }, [path]);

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
    <aside className="sb">
      <NavWatch />
      <button type="button" className="sb-collapse" onClick={toggleMini} aria-label={mini ? "Expand the sidebar" : "Collapse the sidebar"} title={mini ? "Expand" : "Collapse"} aria-expanded={!mini}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <Link href="/" className="sb-logo" aria-label="Furnace & AC Experts, overview"><Logo /></Link>
      <nav className="sb-nav" ref={navRef}>
        {nav.filter((n) => can(user.role, n.needs)).map((n) => {
          const on = n.href === "/" ? path === "/" : path.startsWith(n.href);
          return <Link key={n.href} href={n.href} className={`nv${on ? " on" : ""}`} aria-current={on ? "page" : undefined} title={mini ? n.label : undefined}><NavIcon href={n.href} /><span className="nv-label">{n.label}</span></Link>;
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
  );
}
