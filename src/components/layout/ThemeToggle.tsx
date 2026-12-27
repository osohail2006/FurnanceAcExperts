"use client";
import { useEffect, useState } from "react";

type Theme = "light" | "dark";
type ViewTransitionDoc = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> } };

// Sets the theme on <html>. The inline script in app/layout.tsx applies the saved choice before the first paint.
function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem("theme", theme); } catch {}
}

// Light/dark switch. The new theme wipes across the screen in a circle that grows from the button
// (View Transitions API); browsers without it, or with reduced motion, switch at once.
export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => { setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light"); }, []);

  function toggle(e: React.MouseEvent<HTMLButtonElement>) {
    const next: Theme = theme === "dark" ? "light" : "dark";
    const doc = document as ViewTransitionDoc;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!doc.startViewTransition || still) { apply(next); setTheme(next); return; }

    const box = e.currentTarget.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const root = document.documentElement;
    root.classList.add("theme-wiping");
    const t = doc.startViewTransition(() => { apply(next); setTheme(next); });
    t.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 750, easing: "cubic-bezier(.65,0,.25,1)", pseudoElement: "::view-transition-new(root)" },
      );
    }).catch(() => {});
    t.finished.finally(() => root.classList.remove("theme-wiping"));
  }

  const dark = theme === "dark";
  return (
    <button type="button" className={`theme-btn${dark ? " dark" : ""}`} onClick={toggle} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"} title={dark ? "Light theme" : "Dark theme"}>
      <span className="tb-track" aria-hidden="true">
        <span className="tb-knob">
          <svg className="tb-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" /></svg>
          <svg className="tb-moon" viewBox="0 0 24 24" fill="currentColor"><path d="M20.3 14.6A8.4 8.4 0 0 1 9.4 3.7a8.6 8.6 0 1 0 10.9 10.9Z" /></svg>
        </span>
      </span>
      <span className="tb-label">{dark ? "Dark" : "Light"}</span>
    </button>
  );
}
