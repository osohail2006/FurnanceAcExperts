"use client";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

// Pages seen in this tab since it loaded. Above 1 means the browser's Back stays inside the app.
let seen = 0;

/** Counts page changes in this tab (mounted once, in the sidebar). */
export function NavWatch() {
  const path = usePathname();
  useEffect(() => { seen += 1; }, [path]);
  return null;
}

/**
 * "← Invoices" above a page title. Goes back to where you came from (keeping that list's search and filters);
 * when the page was opened directly (new tab, link, reload) it goes to `href` instead.
 */
export default function BackButton({ href, label, iconOnly }: { href: string; label: string; iconOnly?: boolean }) {
  const router = useRouter();
  return (
    <Link
      href={href}
      className={`back-btn${iconOnly ? " icon" : ""}`}
      title={`Back to ${label}`}
      aria-label={`Back to ${label}`}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0 || seen < 2) return;
        e.preventDefault();
        router.back();
      }}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
      {!iconOnly && <span>{label}</span>}
    </Link>
  );
}
