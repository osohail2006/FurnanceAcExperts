"use client";
import { useEffect, useRef, useState } from "react";

/** What a "are you sure?" question says. `message` may be one string: its first sentence becomes the title. */
export type Ask = { title?: string; message: string; ok?: string; cancel?: string; danger?: boolean };
type Open = Ask & { resolve: (yes: boolean) => void };

let show: ((ask: Open) => void) | null = null;

/**
 * Asks in the app's own dialog instead of the browser's confirm() box. Resolves true when confirmed.
 * Falls back to the browser box only if the dialog isn't on the page (it is mounted in the root layout).
 */
export function askConfirm(ask: Ask): Promise<boolean> {
  if (!show) return Promise.resolve(window.confirm(ask.message));
  return new Promise((resolve) => show!({ ...ask, resolve }));
}

/** Splits "Remove this payment? The amount will show as owed again." into a title and a line under it. */
function split(ask: Ask) {
  if (ask.title) return { title: ask.title, body: ask.message };
  // Split after the question mark when there is one, so names like "Dr. Reyes" stay whole.
  const m = ask.message.match(/^([^]+?\?)\s+([^]+)$/) ?? ask.message.match(/^([^]+?[.!])\s+([^]+)$/);
  return m ? { title: m[1], body: m[2] } : { title: ask.message, body: "" };
}

export default function ConfirmHost() {
  const [open, setOpen] = useState<Open | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const okBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    show = (ask) => setOpen(ask);
    return () => { show = null; };
  }, []);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); okBtn.current?.focus(); }
  }, [open]);

  const answer = (yes: boolean) => {
    if (!open) return;
    open.resolve(yes);
    const d = dialog.current;
    d?.classList.add("closing");
    setTimeout(() => { d?.close(); d?.classList.remove("closing"); setOpen(null); }, 140);
  };

  if (!open) return <dialog ref={dialog} className="confirm" />;
  const { title, body } = split(open);
  return (
    <dialog
      ref={dialog}
      className={`confirm${open.danger ? " danger" : ""}`}
      aria-labelledby="confirm-title"
      onCancel={(e) => { e.preventDefault(); answer(false); }}
      onClick={(e) => { if (e.target === e.currentTarget) answer(false); }}
    >
      <div className="cf-ico" aria-hidden="true">
        {open.danger
          ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /></svg>
          : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" /></svg>}
      </div>
      <h2 id="confirm-title">{title}</h2>
      {body && <p>{body}</p>}
      <div className="cf-actions">
        <button type="button" className="btn ghost" onClick={() => answer(false)}>{open.cancel ?? "Go back"}</button>
        <button type="button" ref={okBtn} className={`btn${open.danger ? " danger-solid" : ""}`} onClick={() => answer(true)}>{open.ok ?? "Yes, continue"}</button>
      </div>
    </dialog>
  );
}
