"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { undo as undoAction } from "@/actions/undo";
import type { Toast } from "@/types";

/** Fired by forms when they submit: the toast for it arrives with the response, on this page or the next. */
export const WATCH_EVENT = "toast:watch";
export const watchForToast = () => window.dispatchEvent(new Event(WATCH_EVENT));
/** Fired when a toast arrives, i.e. the server answered. */
export const SHOWN_EVENT = "toast:shown";

/** How long each toast stays (paused while the pointer is on it). Errors stay longest, so there's time to read the fix. */
const lifeOf = (t: Toast) => (t.kind === "error" ? 12000 : t.undo ? 9000 : 5000);
const MAX = 3;

/** Reads and deletes the toast cookie set by the server (base64url JSON). */
function takeToast(): Toast | null {
  const match = document.cookie.match(/(?:^|;\s*)toast=([^;]+)/);
  if (!match) return null;
  document.cookie = "toast=; Max-Age=0; path=/";
  try {
    const b64 = decodeURIComponent(match[1]).replace(/-/g, "+").replace(/_/g, "/");
    const toast = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)))) as Toast;
    // The cookie is readable and writable by scripts, so only trust links that stay inside the app.
    if (toast.link && !(typeof toast.link.href === "string" && /^\/(?!\/)/.test(toast.link.href))) delete toast.link;
    return toast;
  } catch {
    return null;
  }
}

type Item = Toast & { leaving?: boolean; busy?: boolean };

export default function Toaster() {
  const [items, setItems] = useState<Item[]>([]);
  const pathname = usePathname();
  const poll = useRef<number>();

  const check = useCallback(() => {
    const toast = takeToast();
    if (!toast) return false;
    window.dispatchEvent(new Event(SHOWN_EVENT));
    setItems((list) => (list.some((t) => t.id === toast.id) ? list : [...list.filter((t) => !t.leaving).slice(-(MAX - 1)), toast]));
    return true;
  }, []);

  // On every page change, and while a form is waiting for its answer.
  useEffect(() => {
    check();
  }, [pathname, check]);
  useEffect(() => {
    const watch = () => {
      window.clearInterval(poll.current);
      const until = Date.now() + 15000;
      poll.current = window.setInterval(() => {
        if (check() || Date.now() > until) window.clearInterval(poll.current);
      }, 120);
    };
    window.addEventListener(WATCH_EVENT, watch);
    return () => {
      window.removeEventListener(WATCH_EVENT, watch);
      window.clearInterval(poll.current);
    };
  }, [check]);

  const dismiss = (id: string) => setItems((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
  const remove = (id: string) => setItems((list) => list.filter((t) => t.id !== id));

  async function runUndo(item: Item) {
    if (!item.undo || item.busy) return;
    setItems((list) => list.map((t) => (t.id === item.id ? { ...t, busy: true } : t)));
    try {
      await undoAction(item.undo);
    } finally {
      dismiss(item.id);
      check();
    }
  }

  return (
    <section className="toasts" aria-label="Notifications" aria-live="polite">
      {items.map((t) => (
        <div
          key={t.id}
          role={t.kind === "error" ? "alert" : "status"}
          className={`toast ${t.kind}${t.leaving ? " out" : ""}`}
          style={{ "--life": `${lifeOf(t)}ms` } as CSSProperties}
          onAnimationEnd={(e) => {
            if (e.animationName === "toast-life") dismiss(t.id);
            if (e.animationName === "toast-out") remove(t.id);
          }}
        >
          <span className="toast-ico" aria-hidden="true">
            {t.kind === "error" ? (
              <svg viewBox="0 0 24 24"><path className="toast-mark" d="M12 7v6m0 4h.01" /></svg>
            ) : (
              <svg viewBox="0 0 24 24"><path className="toast-mark" d="m6 12.5 4 4 8-9" /></svg>
            )}
          </span>
          <div className="toast-body">
            <b>{t.title}</b>
            {t.detail && <p>{t.detail}</p>}
            {t.fix && <p className="toast-fix"><span>How to fix</span>{t.fix}</p>}
            {t.link && <Link className="toast-link" href={t.link.href} onClick={() => dismiss(t.id)}>{t.link.label}</Link>}
          </div>
          <div className="toast-actions">
            {t.undo && (
              <button type="button" className="toast-undo" onClick={() => runUndo(t)} disabled={t.busy}>
                {t.busy ? <><span className="spin" aria-hidden="true" />Undoing</> : "Undo"}
              </button>
            )}
            <button type="button" className="toast-x" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
            </button>
          </div>
          <i className="toast-bar" aria-hidden="true" />
        </div>
      ))}
    </section>
  );
}
