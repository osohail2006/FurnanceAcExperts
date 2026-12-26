"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFormState, useFormStatus } from "react-dom";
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
  children?: ReactNode;
};

/** A form tied to a server action: shows its error or notice, disables the button while saving, clears itself on success. */
export default function ActionForm({ action, submit, hidden = {}, className = "form", buttonClass = "btn", confirm, disabled, keepValues, children }: Props) {
  const [state, dispatch] = useFormState(action, {});
  const [saved, setSaved] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.ok) return;
    if (!keepValues) ref.current?.reset();
    setSaved(true);
    const t = setTimeout(() => setSaved(false), 1600);
    return () => clearTimeout(t);
  }, [state.ok, keepValues]);
  return (
    <form
      ref={ref}
      action={dispatch}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
        else setAttempt((n) => n + 1);
      }}
    >
      {Object.entries(hidden).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      {children}
      {state.error && <p key={attempt} className="form-error" role="alert">{state.error}</p>}
      {state.notice && <p key={state.ok} className="form-notice" role="status">{state.notice}</p>}
      <div className="form-actions"><Submit label={submit} className={buttonClass} disabled={disabled} saved={saved} /></div>
    </form>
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
