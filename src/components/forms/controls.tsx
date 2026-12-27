"use client";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { addDays, formatDay } from "@/lib/dates";
import { money } from "@/lib/format";
import { toneFor } from "@/lib/status";

// Building blocks for the entry pages (new job, customer, unit, invoice, expense, appointment).
// They use real form fields, so the form, its drafts and its live summary read them like any input.

/** Tell the form a field changed when its value was set by code (a button), not typed. */
function useNotify(value: string) {
  const ref = useRef<HTMLInputElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    ref.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [value]);
  return ref;
}

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

/** A numbered part of an entry form. Its number turns to the accent colour while you work in it. */
export function Section({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="fsec">
      <header className="fsec-head">
        <i>{n}</i>
        <div><h3>{title}</h3>{hint && <p>{hint}</p>}</div>
      </header>
      <div className="form">{children}</div>
    </section>
  );
}

export type CustomerChoice = {
  id: string; name: string; address: string; phone?: string;
  /** Latest job, e.g. "Furnace repair · Dec 12, 2026". */
  last?: string;
  /** Unpaid balance; only sent to admins. */
  due?: number;
};

/** Search-as-you-type customer box. Shows a small card once someone is picked. */
export function CustomerPicker({ customers, name = "customerId", defaultValue = "", locked, onChange }: { customers: CustomerChoice[]; name?: string; defaultValue?: string; locked?: boolean; onChange?: (id: string) => void }) {
  const [id, setId] = useState(defaultValue);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const proxy = useNotify(id);
  const listId = useId();
  const chosen = customers.find((c) => c.id === id);
  const q = query.trim().toLowerCase();
  const matches = useMemo(
    () => customers.filter((c) => !q || `${c.name} ${c.address} ${c.phone ?? ""}`.toLowerCase().includes(q)).slice(0, 7),
    [customers, q],
  );
  const pick = (c: CustomerChoice) => { setId(c.id); setQuery(""); setOpen(false); onChange?.(c.id); };

  return (
    <div className="cpick">
      {/* Carries the value; visible to the browser's "please fill in" check but not to the eye. */}
      <input ref={proxy} className="proxy" name={name} value={id} required tabIndex={-1} aria-hidden="true" onChange={() => {}} onFocus={() => setOpen(true)} />
      {chosen ? (
        <div className="cp-card pop-in">
          <span className="avatar">{initials(chosen.name)}</span>
          <div className="cp-main">
            <b>{chosen.name}</b>
            <span>{chosen.address || "No address on file"}{chosen.phone ? ` · ${chosen.phone}` : ""}</span>
            <span className="cp-facts">
              <em>{chosen.last ? `Last service: ${chosen.last}` : "First job for this customer"}</em>
              {!!chosen.due && <em className="cp-due">{money(chosen.due)} unpaid</em>}
            </span>
          </div>
          {!locked && <button type="button" className="link-btn" onClick={() => { setId(""); onChange?.(""); setOpen(true); }}>Change</button>}
        </div>
      ) : (
        <div className="cp-search">
          <input
            className="cp-input" type="search" placeholder="Search name, address or phone" autoComplete="off"
            role="combobox" aria-expanded={open} aria-controls={listId} aria-label="Customer"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(0); }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, matches.length - 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
              else if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) { e.preventDefault(); if (matches[active]) pick(matches[active]); }
              else if (e.key === "Escape") setOpen(false);
            }}
          />
          {open && (
            <div className="cp-list" id={listId} role="listbox">
              {matches.map((c, i) => (
                <button key={c.id} type="button" role="option" aria-selected={i === active} className={`cp-opt${i === active ? " on" : ""}`}
                  onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setActive(i)} onClick={() => pick(c)}>
                  <span className="avatar sm">{initials(c.name)}</span>
                  <span><b>{c.name}</b><small>{c.address || "No address on file"}</small></span>
                </button>
              ))}
              {matches.length === 0 && <p className="cp-empty">No customer matches “{query}”.</p>}
              <Link className="cp-new" href="/customers/new" onMouseDown={(e) => e.preventDefault()}>+ New customer</Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export type Choice = { value: string; label: string; icon?: ReactNode; note?: string; dot?: "free" | "busy" | "off"; avatar?: boolean; disabled?: boolean };

/**
 * One-click choice as radio buttons. `look`: tiles (icon cards), pills (status colours) or chips (people).
 * Controlled when `value` is given, otherwise it keeps its own.
 */
export function Choices({ name, options, value, defaultValue, onChange, look = "pills", required, label }: {
  name: string; options: Choice[]; value?: string; defaultValue?: string; onChange?: (v: string) => void; look?: "tiles" | "pills" | "chips"; required?: boolean; label: string;
}) {
  const [own, setOwn] = useState(defaultValue ?? "");
  const current = value ?? own;
  return (
    <div className={`choices ${look}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={o.value} className={`choice${current === o.value ? " on" : ""}${o.disabled ? " off" : ""}${look === "pills" ? ` tone-${toneFor(o.value)}` : ""}`}>
          <input type="radio" name={name} value={o.value} checked={current === o.value} required={required} disabled={o.disabled}
            onChange={() => { setOwn(o.value); onChange?.(o.value); }} />
          {o.avatar && <span className="avatar sm">{initials(o.label)}{o.dot && <i className={`dot ${o.dot}`} />}</span>}
          {o.icon && <span className="choice-ico">{o.icon}</span>}
          <span className="choice-text"><b>{o.label}</b>{o.note && <small>{o.note}</small>}</span>
        </label>
      ))}
    </div>
  );
}

/** Quick date buttons (Today, Tomorrow) plus the date field for anything else. */
export function DatePick({ name, today, defaultValue, value, onChange, max }: { name: string; today: string; defaultValue?: string; value?: string; onChange?: (v: string) => void; max?: string }) {
  const [own, setOwn] = useState(defaultValue ?? today);
  const current = value ?? own;
  const ref = useNotify(current);
  const set = (v: string) => { setOwn(v); onChange?.(v); };
  const tomorrow = addDays(today, 1);
  const quick = [{ label: "Today", v: today }, ...(max && tomorrow > max ? [{ label: "Yesterday", v: addDays(today, -1) }] : [{ label: "Tomorrow", v: tomorrow }])];
  return (
    <div className="datepick">
      {quick.map((q) => (
        <button key={q.label} type="button" className={`dp-btn${current === q.v ? " on" : ""}`} onClick={() => set(q.v)}>
          {q.label}<small>{formatDay(q.v)}</small>
        </button>
      ))}
      <input ref={ref} name={name} type="date" required max={max} value={current} onChange={(e) => set(e.target.value)} aria-label="Pick a date" />
    </div>
  );
}

/** Money field with a $ in front and lined-up figures. `big` for the main amount of a form. */
export function MoneyInput({ big, ...props }: { big?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <span className={`money-in${big ? " big" : ""}`}>
      <span aria-hidden="true">$</span>
      <input type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" {...props} />
    </span>
  );
}

/** Icons for the service types. */
export const serviceIcon = (type: string) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {type === "Repair" && <path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 0-2-2ZM6 6l3 3M4 8l2-4 4 2" />}
    {type === "Installation" && <path d="M12 3v11m0 0 4-4m-4 4-4-4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />}
    {type === "Maintenance" && <path d="M12 3a9 9 0 1 0 9 9M12 7v5l3 2M17 3l4 4-4 4" />}
    {type !== "Repair" && type !== "Installation" && type !== "Maintenance" && <path d="M5 12h.01M12 12h.01M19 12h.01M4 6h16v12H4z" />}
  </svg>
);

/** A line of the summary card: label on the left, value on the right. */
export function SumRow({ label, children, strong, muted }: { label: string; children: ReactNode; strong?: boolean; muted?: boolean }) {
  return <div className={`sum-row${strong ? " strong" : ""}${muted ? " muted" : ""}`}><span>{label}</span><b>{children}</b></div>;
}
