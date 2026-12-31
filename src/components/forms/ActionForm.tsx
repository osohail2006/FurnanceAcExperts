"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { askConfirm } from "@/components/ui/ConfirmDialog";
import { watchForToast } from "@/components/ui/Toaster";
import type { FormState } from "@/types";

type Props = {
  action: (state: FormState, data: FormData) => Promise<FormState>;
  submit: string;
  hidden?: Record<string, string>;
  className?: string;
  buttonClass?: string;
  /** Asks this question before submitting. */
  confirm?: string;
  disabled?: boolean;
  /** Keep what was typed after a successful save (for example an import report next to its input). */
  keepValues?: boolean;
  /**
   * Keeps what is typed in this browser under this name until it is saved, so a refresh or a closed tab doesn't lose it.
   * Only for forms of plain inputs (no fields driven by React state).
   */
  draft?: string;
  /**
   * Entry layout: numbered sections (children) on the left, this live summary on the right with the save button in it.
   * It is called with the form's current values on every change.
   */
  summary?: (values: FormValues) => ReactNode;
  children?: ReactNode;
};

/** The form's current values, read from the fields themselves (so plain inputs need no React state). */
export type FormValues = { get: (name: string) => string; all: (name: string) => string[] };
const readValues = (form: HTMLFormElement | null): FormValues => {
  const data = form ? new FormData(form) : null;
  return {
    get: (name) => { const v = data?.get(name); return typeof v === "string" ? v : ""; },
    all: (name) => (data?.getAll(name) ?? []).filter((v): v is string => typeof v === "string"),
  };
};

type Draft = { at: number; values: Record<string, string> };
const DRAFT_DAYS = 7;
const draftKey = (name: string) => `draft:${name}`;

/** The fields worth keeping: what the person typed or picked. Not hidden fields, passwords or files. */
function draftFields(form: HTMLFormElement) {
  return Array.from(form.elements).filter(
    (el): el is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement =>
      (el instanceof HTMLInputElement && !["hidden", "password", "file", "submit", "button", "checkbox", "radio"].includes(el.type)) ||
      el instanceof HTMLSelectElement ||
      el instanceof HTMLTextAreaElement,
  ).filter((el) => el.name);
}

function ago(at: number) {
  const min = Math.round((Date.now() - at) / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
}

/** A form tied to a server action: shows its error or notice, disables the button while saving, clears itself on success. */
export default function ActionForm({ action, submit, hidden = {}, className = "form", buttonClass = "btn", confirm, disabled, keepValues, draft, summary, children }: Props) {
  const [state, dispatch] = useFormState(action, {});
  const [saved, setSaved] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [restored, setRestored] = useState<number | null>(null);
  const ref = useRef<HTMLFormElement>(null);
  const timer = useRef<number>();
  const submitted = useRef(false);
  const confirmed = useRef(false);
  const [values, setValues] = useState<FormValues>(() => readValues(null));
  const [draftAt, setDraftAt] = useState<number | null>(null);
  const refresh = () => { if (summary) setValues(readValues(ref.current)); };
  // Read once the fields are on the page (and again after a draft is put back, below).
  const hasSummary = !!summary;
  useEffect(() => { if (hasSummary) setValues(readValues(ref.current)); }, [hasSummary]);

  useEffect(() => {
    if (!state.ok) return;
    if (!keepValues) ref.current?.reset();
    if (draft) localStorage.removeItem(draftKey(draft));
    setDraftAt(null);
    if (summary) setValues(readValues(ref.current));
    setRestored(null);
    setSaved(true);
    const t = setTimeout(() => setSaved(false), 1600);
    return () => clearTimeout(t);
  }, [state.ok, keepValues, draft, hasSummary]);

  // A failed save keeps the draft; leaving the page after a successful save (a redirect) drops it.
  useEffect(() => {
    if (state.error) submitted.current = false;
  }, [state.error, attempt]);

  // Put back an unsaved draft when the form opens.
  useEffect(() => {
    if (!draft || !ref.current) return;
    const key = draftKey(draft);
    try {
      const saved: Draft | null = JSON.parse(localStorage.getItem(key) ?? "null");
      if (!saved || Date.now() - saved.at > DRAFT_DAYS * 86400000) {
        localStorage.removeItem(key);
        return;
      }
      let changed = false;
      for (const el of draftFields(ref.current)) {
        if (el.name in saved.values && el.value !== saved.values[el.name]) {
          el.value = saved.values[el.name];
          changed = true;
        }
      }
      if (changed) {
        setRestored(saved.at);
        setDraftAt(saved.at);
        setValues(readValues(ref.current));
      }
      else localStorage.removeItem(key);
    } catch {
      localStorage.removeItem(key);
    }
    return () => {
      window.clearTimeout(timer.current);
      if (submitted.current) localStorage.removeItem(key);
    };
  }, [draft]);

  const keepDraft = () => {
    if (!draft) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (!ref.current) return;
      const values = Object.fromEntries(draftFields(ref.current).map((el) => [el.name, el.value]));
      try {
        const at = Date.now();
        localStorage.setItem(draftKey(draft), JSON.stringify({ at, values } satisfies Draft));
        setDraftAt(at);
      } catch {
        // Storage full or blocked: drafts are a convenience.
      }
    }, 400);
  };

  const discard = () => {
    if (!draft) return;
    localStorage.removeItem(draftKey(draft));
    ref.current?.reset();
    setRestored(null);
    setDraftAt(null);
    if (summary) setValues(readValues(ref.current));
  };

  const changed = () => {
    if (draft) keepDraft();
    refresh();
  };

  return (
    <form
      ref={ref}
      action={dispatch}
      className={summary ? "entry" : className}
      onInput={draft || summary ? changed : undefined}
      onChange={draft || summary ? changed : undefined}
      onKeyDown={(e) => {
        // Ctrl+Enter (Cmd+Enter on a Mac) saves from any field.
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          ref.current?.requestSubmit();
        }
      }}
      onSubmit={(e) => {
        // Ask in the app's own dialog; once confirmed, submit again with the same button.
        if (confirm && !confirmed.current) {
          e.preventDefault();
          const form = e.currentTarget, by = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
          const danger = /danger/.test(buttonClass) || /delete|remove|cancel/i.test(`${submit} ${confirm}`);
          askConfirm({ message: confirm, ok: submit, danger }).then((yes) => {
            if (!yes) return;
            confirmed.current = true;
            form.requestSubmit(by ?? undefined);
            confirmed.current = false;
          });
        } else {
          submitted.current = true;
          setAttempt((n) => n + 1);
          watchForToast();
        }
      }}
    >
      {summary ? (
        <>
          <div className="entry-main">
            {restored !== null && <DraftBar at={restored} onDiscard={discard} />}
            {Object.entries(hidden).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
            {children}
            {state.error && <p key={attempt} className="form-error" role="alert">{state.error}</p>}
            {state.notice && <p key={state.ok} className="form-notice" role="status">{state.notice}</p>}
          </div>
          <aside className="entry-side">
            <div className="summary">
              {summary(values)}
              <Submit label={submit} className="btn accent block" disabled={disabled} saved={saved} />
              <p className="sum-foot">
                {draft && <span className={draftAt ? "sum-saved" : undefined}>{draftAt ? `Draft saved · ${ago(draftAt)}` : "Drafts save as you type"}</span>}
                <span className="keys-hint"><kbd>Ctrl</kbd> + <kbd>Enter</kbd> to save</span>
              </p>
            </div>
          </aside>
          {/* Phones: Save stays in reach however long the form is (CSS shows it only there). */}
          <div className="save-bar"><Submit label={submit} className="btn accent block" disabled={disabled} saved={saved} /></div>
        </>
      ) : (
        <>
      {restored !== null && (
        <p className="draft-bar" role="status">
          <span><b>Unsaved changes restored</b> from {ago(restored)}. Save to keep them.</span>
          <button type="button" className="link-btn" onClick={discard}>Discard</button>
        </p>
      )}
      {Object.entries(hidden).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      {children}
      {state.error && <p key={attempt} className="form-error" role="alert">{state.error}</p>}
      {state.notice && <p key={state.ok} className="form-notice" role="status">{state.notice}</p>}
      <div className="form-actions"><Submit label={submit} className={buttonClass} disabled={disabled} saved={saved} /></div>
        </>
      )}
    </form>
  );
}

function DraftBar({ at, onDiscard }: { at: number; onDiscard: () => void }) {
  return (
    <p className="draft-bar" role="status">
      <span><b>Unsaved changes restored</b> from {ago(at)}. Save to keep them.</span>
      <button type="button" className="link-btn" onClick={onDiscard}>Discard</button>
    </p>
  );
}

function Submit({ label, className, disabled, saved }: { label: string; className: string; disabled?: boolean; saved: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button className={`${className}${pending ? " is-busy" : ""}${saved && !pending ? " is-saved" : ""}`} disabled={pending || disabled}>
      {pending ? <><span className="spin" aria-hidden="true" />Saving…</> : saved ? "✓ Saved" : label}
    </button>
  );
}
