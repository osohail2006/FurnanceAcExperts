"use client";
import Link from "next/link";
import { useState } from "react";
import { saveJob } from "@/actions/jobs";
import ActionForm from "@/components/forms/ActionForm";
import Field, { Options } from "@/components/forms/Field";
import { JOB_STATUSES, SERVICE_TYPES, type Job } from "@/types";

type Option = { id: string; name: string };
type Props = {
  customers: Option[];
  technicians: Option[];
  /** Units that can go on this job. Names only: this form is used by data entry, so no prices. */
  units: (Option & { model: string })[];
  values: Partial<Job>;
  appointmentId?: string;
};

export default function JobForm({ customers, technicians, units, values, appointmentId }: Props) {
  const [parts, setParts] = useState((values.parts ?? []).map((p) => p.equipmentId));
  const models = Array.from(new Set(units.map((u) => u.model)));

  return (
    <ActionForm
      action={saveJob}
      submit={values.id ? "Save changes" : "Save job"}
      hidden={{ id: values.id ?? "", appointmentId: appointmentId ?? "", parts: JSON.stringify(parts.map((equipmentId) => ({ equipmentId }))) }}
    >
      <Field label="Customer">
        <select name="customerId" required defaultValue={values.customerId ?? ""}>
          <option value="" disabled>Choose a customer</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Technician">
        <select name="technicianId" required defaultValue={values.technicianId ?? ""}>
          <option value="" disabled>Choose a technician</option>
          {technicians.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </Field>
      <Field label="Service provided"><input name="service" required maxLength={200} placeholder="e.g. Furnace repair" defaultValue={values.service} /></Field>
      <Field label="Service type"><select name="type" defaultValue={values.type}><Options values={SERVICE_TYPES} /></select></Field>
      <Field label="Date"><input name="date" type="date" required defaultValue={values.date} /></Field>
      <Field label="Status"><select name="status" defaultValue={values.status}><Options values={JOB_STATUSES} /></select></Field>
      <Field label="Service charge ($)" hint="Labour only, without equipment"><input name="charge" type="number" min="0" step="0.01" required defaultValue={values.charge} /></Field>

      <fieldset className="lines wide">
        <legend>Equipment from inventory</legend>
        {parts.map((id, i) => (
          <div className="line parts pop-in" key={i}>
            <select aria-label="Unit" required value={id} onChange={(e) => setParts(parts.map((p, n) => (n === i ? e.target.value : p)))}>
              <option value="" disabled>Choose a unit (model · serial #)</option>
              {models.map((m) => (
                <optgroup key={m} label={m}>
                  {units.filter((u) => u.model === m).map((u) => <option key={u.id} value={u.id} disabled={u.id !== id && parts.includes(u.id)}>{u.name}</option>)}
                </optgroup>
              ))}
            </select>
            <button type="button" className="btn sm ghost" onClick={() => setParts(parts.filter((_, n) => n !== i))}>Remove</button>
          </div>
        ))}
        <button type="button" className="btn sm ghost" disabled={parts.length >= units.length} onClick={() => setParts([...parts, ""])}>+ Add unit</button>
        <small>{units.length ? "The unit leaves stock when the invoice is generated." : "No units in stock right now."}</small>
      </fieldset>
      <Field label="Notes (optional)" wide><textarea name="notes" rows={3} maxLength={2000} defaultValue={values.notes} /></Field>
      {!values.id && !appointmentId && <p className="sub small wide">New customer? <Link className="link" href="/customers/new">Add them first</Link>.</p>}
    </ActionForm>
  );
}
