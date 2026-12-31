"use client";
import { useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { dismissPhoneCall, refreshCalls, reviewCall, simulateCall, unignore } from "@/actions/calls";
import ActionForm from "@/components/forms/ActionForm";
import Field, { Options } from "@/components/forms/Field";
import { Choices, serviceIcon } from "@/components/forms/controls";
import DataTable from "@/components/ui/DataTable";
import { watchForToast } from "@/components/ui/Toaster";
import { callLength, showPhone } from "@/lib/callers";
import { addDays, formatDate, formatTime } from "@/lib/dates";
import { plural } from "@/lib/format";
import { LEAD_SOURCES, SERVICE_TYPES, type CallResult, type IgnoredNumber } from "@/types";

/** All unsorted calls of one number, shown as one card. */
export type ReviewItem = { id: string; number: string; name: string; customer: string | null; place: string; result: CallResult; at: string; seconds: number; answeredBy: string; count: number };
export type LogRow = { id: string; at: string; who: string; number: string; result: CallResult; seconds: number; answeredBy: string; state: string; leadId: string | null };
type Mode = "real" | "demo" | "off";

const when = (at: string, today: string) => `${at.startsWith(today) ? "Today" : at.startsWith(addDays(today, -1)) ? "Yesterday" : formatDate(at.slice(0, 10))} ${formatTime(at)}`;

/** Calls from the phone system waiting for one tap: a lead, or not. */
export default function CallReview({ items, log, ignored, mode, today, canConnect, error }: { items: ReviewItem[]; log: LogRow[]; ignored: IgnoredNumber[]; mode: Mode; today: string; canConnect: boolean; error: string | null }) {
  const [open, setOpen] = useState<string | null>(null);
  if (mode === "off" && !log.length)
    return canConnect ? <p className="hint-bar">Calls can land here by themselves. <a className="link" href="/connections">Connect RingCentral →</a></p> : null;
  return (
    <div className="cd review">
      <div className="cd-head">
        <div>
          <h3>Phone calls to sort {items.length > 0 && <b className="badge">{items.length}</b>} {mode === "demo" && <span className="demo-tag">Demo</span>}</h3>
          <p className="sub small">{mode === "demo" ? "Pretend calls, shown the way RingCentral will deliver the real ones." : "Straight from RingCentral. One tap turns a call into a lead."}</p>
        </div>
        <div className="btn-row">
          {mode === "demo"
            ? <ActionForm action={simulateCall} submit="Simulate a call" className="inline" buttonClass="btn sm" />
            : <ActionForm action={refreshCalls} submit="Check for new calls" className="inline" buttonClass="btn sm ghost" />}
        </div>
      </div>
      {error && <p className="form-error">Calls aren&apos;t coming in: {error}</p>}
      {items.length === 0 && <p className="all-clear"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9" /></svg>Every call is sorted.</p>}
      <ul className="rv-list">
        {items.map((c) => (
          <li key={c.id} className={`rv${open === c.id ? " open" : ""}`}>
            <div className="rv-row">
              <span className={`rv-ico r-${c.result.toLowerCase()}`} title={c.result} aria-hidden="true"><ResultIcon result={c.result} /></span>
              <div className="rv-who">
                <b>{c.customer ?? (c.name || showPhone(c.number) || "Private number")}{c.customer && <em className="sum-chip">Customer</em>}{c.count > 1 && <em className="sum-chip warn-chip">{c.count} calls</em>}</b>
                <span>{[c.number && (c.customer || c.name) && showPhone(c.number), c.place, when(c.at, today)].filter(Boolean).join(" · ")}</span>
                <span>{c.result === "Answered" ? `Answered${c.answeredBy ? ` by ${c.answeredBy}` : ""}, ${callLength(c.seconds)}` : c.result === "Voicemail" ? "Left a voicemail" : "Missed"}</span>
              </div>
              <div className="rv-acts">
                {c.number && c.result !== "Answered" && <a className="btn sm ghost" href={`tel:${c.number}`}>Call back</a>}
                <button type="button" className={`btn sm${open === c.id ? " ghost" : " accent"}`} aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>{open === c.id ? "Close" : "It's a lead"}</button>
                <ActionForm action={dismissPhoneCall} submit="Not a lead" className="inline" buttonClass="btn sm ghost" hidden={{ id: c.id }} />
              </div>
            </div>
            {open === c.id && <LeadStep item={c} />}
          </li>
        ))}
      </ul>
      <details className="fold-list rv-log">
        <summary><b>Phone log</b><span>Last {plural(log.length, "call")}{ignored.length ? ` · ${plural(ignored.length, "number")} ignored` : ""}</span></summary>
        <div className="fold-items">
          <DataTable rows={log} empty="No calls yet." columns={[
            { header: "Caller", card: "title", cell: (r) => (r.leadId ? <a className="link" href={`/leads/${r.leadId}`}>{r.who}</a> : <b>{r.who}</b>) },
            { header: "Number", card: "sub", cell: (r) => (r.number ? showPhone(r.number) : "Private") },
            { header: "When", card: "side2", cell: (r) => when(r.at, today) },
            { header: "Result", card: "side", cell: (r) => <span className={`pill pill-${r.result === "Answered" ? "g" : r.result === "Missed" ? "r" : "a"}`}>{r.result}</span> },
            { header: "Length", card: "sub", cell: (r) => (r.seconds ? `${callLength(r.seconds)}${r.answeredBy ? ` · ${r.answeredBy}` : ""}` : "—") },
            { header: "Sorted as", card: "sub", cell: (r) => ({ review: "To sort", lead: "Lead", dismissed: "Not a lead", ignored: "Ignored number" })[r.state] ?? r.state },
          ]} />
          {ignored.map((n) => (
            <div className="d-row" key={n.number}>
              <span>Ignored: {n.name || showPhone(n.number)} · {showPhone(n.number)}</span>
              <ActionForm action={unignore} submit="Stop ignoring" className="inline" buttonClass="link-btn" hidden={{ number: n.number }} />
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

/** The few things worth adding while the call is fresh. The number, day and caller are filled in already. */
function LeadStep({ item }: { item: ReviewItem }) {
  const [state, act] = useFormState(reviewCall, {});
  return (
    <div className="rv-form pop-in">
      <form action={act} className="form" onSubmit={() => watchForToast()}>
        <input type="hidden" name="id" value={item.id} />
        <Field label="Name"><input name="name" maxLength={200} autoComplete="off" placeholder="Who called?" defaultValue={item.customer ?? item.name} /></Field>
        <Field label="What they need"><input name="need" maxLength={500} autoComplete="off" placeholder="e.g. Furnace not starting" autoFocus /></Field>
        <div className="field wide"><span>Service type</span><Choices name="type" label="Service type" look="tiles" defaultValue="Repair" options={SERVICE_TYPES.map((t) => ({ value: t, label: t, icon: serviceIcon(t) }))} /></div>
        <Field label="How they found you" wide><select name="source" defaultValue={item.customer ? "Repeat customer" : ""}><option value="">Not asked</option><Options values={LEAD_SOURCES} /></select></Field>
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
        <Steps />
      </form>
      {item.number && (
        <ActionForm action={dismissPhoneCall} submit="Always ignore this number" className="inline rv-ignore" buttonClass="link-btn" hidden={{ id: item.id, ignore: "yes" }}
          confirm={`Always ignore ${showPhone(item.number)}? Use it for spam and suppliers. Its calls stay in the phone log but no longer need sorting.`} />
      )}
    </div>
  );
}
function Steps() {
  const { pending, data } = useFormStatus();
  const next = data?.get("next");
  const label = (v: string, text: string) => (pending && next === v ? <><span className="spin" aria-hidden="true" />Saving…</> : text);
  return (
    <div className="form-actions rv-steps">
      <button className="btn accent" name="next" value="job" disabled={pending}>{label("job", "Create job")}</button>
      <button className="btn" name="next" value="visit" disabled={pending}>{label("visit", "Book a visit")}</button>
      <button className="btn ghost" name="next" value="save" disabled={pending}>{label("save", "Save for later")}</button>
    </div>
  );
}
export function ResultIcon({ result }: { result: CallResult }) {
  return <svg viewBox="0 0 24 24"><path d={result === "Answered" ? "M18 6 8 16M8 8.5V16h7.5" : result === "Voicemail" ? "M7 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm10 0a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM7 15.5h10" : "M7 7l10 10M17 7 7 17"} /></svg>;
}
