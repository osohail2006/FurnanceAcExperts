"use client";
import { saveLead } from "@/actions/leads";
import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import { Choices, Section, serviceIcon } from "@/components/forms/controls";
import { formatDate } from "@/lib/dates";
import { LEAD_SOURCES, SERVICE_TYPES, type Lead } from "@/types";

/** Fast entry while on the phone: a number or a name is enough, the rest can follow. */
export default function LeadForm({ today, lead, sources = [], from }: { today: string; lead?: Lead; sources?: string[]; from?: { phone: string; name: string } }) {
  const suggestions = Array.from(new Set([...LEAD_SOURCES, ...sources])).sort();
  return (
    <ActionForm
      action={saveLead}
      submit={lead ? "Save changes" : "Save call"}
      hidden={lead && { id: lead.id }}
      draft={from ? undefined : `lead:${lead?.id ?? "new"}`}
      summary={(v) => (
        <>
          <div className="sum-head"><span>{lead ? `Call ${lead.id}` : "New call"}</span>{v.get("source") && <span className="sum-chip">{v.get("source")}</span>}</div>
          <div className="sum-who">
            <b className={v.get("name") || v.get("phone") ? undefined : "sum-placeholder"}>{v.get("name") || v.get("phone") || "Who called?"}</b>
            {v.get("name") && v.get("phone") && <span>{v.get("phone")}</span>}
            {v.get("address") && <span>{v.get("address")}</span>}
          </div>
          <div className="sum-sec">
            <div className="sum-line">{serviceIcon(v.get("type"))}<b>{v.get("need") || v.get("type") || "Service"}</b></div>
            {v.get("date") && <div className="sum-line muted">Called {formatDate(v.get("date"))}</div>}
            {v.get("followUpOn") && <div className="sum-line muted">Call back {formatDate(v.get("followUpOn"))}</div>}
          </div>
          {!lead && <p className="sum-note">After saving you can turn it into a job, book a visit, or mark it as not landed.</p>}
        </>
      )}
    >
      <Section n={1} title="Who called" hint="A name or a phone number is enough.">
        <Field label="Phone"><input name="phone" type="tel" maxLength={40} placeholder="416-555-0100" autoFocus={!lead && !from} defaultValue={lead?.phone ?? from?.phone} /></Field>
        <Field label="Name"><input name="name" maxLength={200} autoComplete="off" placeholder="e.g. Aisha Rahman" defaultValue={lead?.name ?? from?.name} /></Field>
      </Section>
      <Section n={2} title="What they need">
        <div className="field wide">
          <span>Service type</span>
          <Choices name="type" label="Service type" look="tiles" defaultValue={lead?.type ?? "Repair"} options={SERVICE_TYPES.map((t) => ({ value: t, label: t, icon: serviceIcon(t) }))} />
        </div>
        <Field label="What they need (optional)" wide><input name="need" maxLength={500} placeholder="e.g. Furnace not starting" defaultValue={lead?.need} /></Field>
      </Section>
      <Section n={3} title="The call">
        <Field label="Date of the call"><input name="date" type="date" required max={today} defaultValue={lead?.date ?? today} /></Field>
        <Field label="Lead source" hint="How they found you">
          <input name="source" list="call-sources" maxLength={100} autoComplete="off" placeholder="e.g. Google" defaultValue={lead?.source} />
          <datalist id="call-sources">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
        {!lead && <Field label="Call back on (optional)" hint="You'll be reminded on the overview"><input name="followUpOn" type="date" min={today} /></Field>}
        {!lead && <Field label="Notes (optional)" wide><textarea name="note" rows={2} maxLength={2000} placeholder="Price given, what was agreed" /></Field>}
      </Section>
      <Section n={4} title="Address & email" hint="Can wait until they book.">
        <Field label="Address" wide><input name="address" maxLength={300} placeholder="Street, city" defaultValue={lead?.address} /></Field>
        <Field label="Email"><input name="email" type="email" placeholder="name@example.com" defaultValue={lead?.email} /></Field>
      </Section>
    </ActionForm>
  );
}
