"use client";
import { useState } from "react";
import { saveJob } from "@/actions/jobs";
import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import { Choices, CustomerPicker, DatePick, MoneyInput, Section, SumRow, serviceIcon, type CustomerChoice } from "@/components/forms/controls";
import StatusPill from "@/components/ui/StatusPill";
import { round2 } from "@/lib/billing";
import { formatLongDate } from "@/lib/dates";
import { money, plural } from "@/lib/format";
import { JOB_STATUSES, SERVICE_TYPES, type Job } from "@/types";

type Unit = { id: string; name: string; model: string; price?: number | null };
type Props = {
  today: string;
  /** Admin: unit prices and unpaid balances are shown. Data entry gets none of them from the server. */
  withMoney: boolean;
  customers: CustomerChoice[];
  technicians: { id: string; name: string; services: string[]; visits: Record<string, number> }[];
  units: Unit[];
  covered: { id: string; name: string; customerId: string; status: string; note: string }[];
  values: Partial<Job>;
  appointmentId?: string;
  leadId?: string;
};

export default function JobForm({ today, withMoney, customers, technicians, units, covered, values, appointmentId, leadId }: Props) {
  const [parts, setParts] = useState((values.parts ?? []).map((p) => ({ id: p.equipmentId, years: String(p.warrantyYears) })));
  const [customerId, setCustomerId] = useState(values.customerId ?? "");
  const [type, setType] = useState<string>(values.type ?? "Repair");
  const theirs = type === "Maintenance" ? covered.filter((c) => c.customerId === customerId) : [];
  const [date, setDate] = useState(values.date ?? today);
  const models = Array.from(new Set(units.map((u) => u.model)));
  const unit = (id: string) => units.find((u) => u.id === id);
  // A job made from an appointment keeps its customer and technician (the server checks this too).
  const fromAppointment = !!appointmentId;
  const statuses = JOB_STATUSES.filter((s) => values.id || s !== "Cancelled");

  return (
    <ActionForm
      action={saveJob}
      submit={values.id ? "Save changes" : "Create job"}
      hidden={{ id: values.id ?? "", appointmentId: appointmentId ?? "", leadId: leadId ?? "", parts: JSON.stringify(parts.filter((p) => p.id).map((p) => ({ equipmentId: p.id, warrantyYears: p.years }))) }}
      summary={(v) => {
        const customer = customers.find((c) => c.id === v.get("customerId"));
        const tech = technicians.find((t) => t.id === v.get("technicianId"));
        const charge = Number(v.get("charge")) || 0;
        const chosen = parts.flatMap((p) => { const u = unit(p.id); return u ? [{ ...u, years: Number(p.years) || 0 }] : []; });
        const total = round2(charge + chosen.reduce((s, u) => s + (u.price ?? 0), 0));
        const serviced = theirs.filter((u) => v.all("serviced").includes(u.id));
        return (
          <>
            <div className="sum-head"><span>{values.id ? `Job ${values.id}` : "Job summary"}</span>{v.get("status") && <StatusPill status={v.get("status")} />}</div>
            <div className="sum-who">
              <b className={customer ? undefined : "sum-placeholder"}>{customer?.name ?? "Choose a customer"}</b>
              {customer?.address && <span>{customer.address}</span>}
            </div>
            <div className="sum-sec">
              <div className="sum-line">{serviceIcon(type)}<b>{v.get("service") || type || "Service"}</b></div>
              <div className="sum-line muted">{formatLongDate(v.get("date") || date)}</div>
              <div className="sum-line muted">Technician: {tech?.name ?? "not chosen yet"}</div>
            </div>
            <div className="sum-sec">
              <SumRow label="Labour">{money(charge)}</SumRow>
              {chosen.map((u) => <SumRow key={u.id} label={u.years ? `${u.name} · ${u.years}-year warranty` : u.name} muted={!withMoney}>{withMoney ? (u.price === null || u.price === undefined ? "No price" : money(u.price)) : "on invoice"}</SumRow>)}
            </div>
            {theirs.length > 0 && (
              <div className="sum-sec">
                {serviced.length ? serviced.map((u) => <div className="sum-line" key={u.id}><b>✓</b> Yearly service: {u.name}</div>)
                  : <p className="sum-note">No unit is ticked, so this won&apos;t count as anyone&apos;s yearly maintenance.</p>}
              </div>
            )}
            {withMoney ? (
              <div className="sum-total">
                <SumRow label="Total" strong>{money(total)}</SumRow>
              </div>
            ) : (
              chosen.length > 0 && <p className="sum-note">{plural(chosen.length, "unit")} priced on the invoice.</p>
            )}
          </>
        );
      }}
    >
      <Section n={1} title="Customer & technician" hint={fromAppointment ? "From the appointment; they can't be changed here." : undefined}>
        <div className="field wide"><span>Customer</span><CustomerPicker customers={customers} defaultValue={values.customerId ?? ""} locked={fromAppointment} onChange={setCustomerId} /></div>
        <div className="field wide">
          <span>Technician</span>
          <Choices name="technicianId" label="Technician" look="chips" required defaultValue={values.technicianId ?? ""}
            options={technicians.map((t) => {
              const n = t.visits[date] ?? 0;
              return { value: t.id, label: t.name, avatar: true, dot: n ? "busy" : "free", note: n ? `${plural(n, "visit")} that day` : "Free that day", disabled: fromAppointment && t.id !== values.technicianId };
            })} />
        </div>
      </Section>

      <Section n={2} title="The work">
        <div className="field wide">
          <span>Service type</span>
          <Choices name="type" label="Service type" look="tiles" value={type} onChange={setType} options={SERVICE_TYPES.map((t) => ({ value: t, label: t, icon: serviceIcon(t) }))} />
        </div>
        <Field label="Service provided" hint="Optional detail, e.g. Furnace igniter replaced" wide><input name="service" maxLength={200} placeholder="Leave blank to use the service type" defaultValue={values.service} /></Field>
        {type === "Maintenance" && customerId && (
          <fieldset className="lines wide">
            <legend>Units serviced on this job</legend>
            {theirs.length > 0 ? (
              <div className="svc-list">
                {theirs.map((u) => (
                  <label key={u.id} className="svc"><input type="checkbox" name="serviced" value={u.id} defaultChecked={values.serviced?.includes(u.id)} /><span><b>{u.name}</b><small>{u.note}</small></span></label>
                ))}
              </div>
            ) : <p className="sub small">This customer has no units under warranty.</p>}
            {theirs.length > 0 && <small>Ticked units get their yearly service recorded when the job is completed.</small>}
          </fieldset>
        )}
      </Section>

      <Section n={3} title="Schedule">
        <div className="field wide"><span>Date</span><DatePick name="date" today={today} value={date} onChange={setDate} /></div>
        <div className="field wide">
          <span>Status</span>
          <Choices name="status" label="Status" look="pills" defaultValue={values.status ?? "Scheduled"} options={statuses.map((s) => ({ value: s, label: s }))} />
        </div>
      </Section>

      <Section n={4} title="Charges & equipment">
        <Field label="Service charge" hint="Labour only, without equipment"><MoneyInput big name="charge" required defaultValue={values.charge} /></Field>
        <fieldset className="lines wide">
          <legend>Equipment from inventory</legend>
          {parts.map((part, i) => {
            const u = unit(part.id);
            return (
              <div className={`unit-row pop-in${withMoney ? " priced" : ""}`} key={i}>
                <select aria-label="Unit" required value={part.id} onChange={(e) => setParts(parts.map((p, n) => (n === i ? { ...p, id: e.target.value } : p)))}>
                  <option value="" disabled>Choose a unit (model · serial #)</option>
                  {models.map((m) => (
                    <optgroup key={m} label={m}>
                      {units.filter((x) => x.model === m).map((x) => <option key={x.id} value={x.id} disabled={x.id !== part.id && parts.some((p) => p.id === x.id)}>{x.name}</option>)}
                    </optgroup>
                  ))}
                </select>
                <select aria-label="Warranty" required value={part.years} onChange={(e) => setParts(parts.map((p, n) => (n === i ? { ...p, years: e.target.value } : p)))}>
                  <option value="" disabled>Warranty given…</option>
                  <option value="0">No warranty</option>
                  {Array.from({ length: 20 }, (_, y) => <option key={y} value={y + 1}>{y ? `${y + 1} years` : "1 year"} warranty</option>)}
                </select>
                {withMoney && <span className="ur-fig"><small>Price</small>{u?.price === null || u?.price === undefined ? "—" : money(u.price)}</span>}
                <button type="button" className="ur-x" aria-label="Remove unit" onClick={() => setParts(parts.filter((_, n) => n !== i))}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
                </button>
              </div>
            );
          })}
          <button type="button" className="dropzone" disabled={parts.length >= units.length} onClick={() => setParts([...parts, { id: "", years: "" }])}>
            <b>+ Add a unit from stock</b>
            <small>{units.length ? `${plural(units.length - parts.length, "unit")} available · the warranty starts on the job date once it is completed` : "No units in stock right now"}</small>
          </button>
        </fieldset>
      </Section>

      <Section n={5} title="Notes">
        <Field label="Notes (optional)" wide><textarea name="notes" rows={3} maxLength={2000} placeholder="Anything the technician or office should know" defaultValue={values.notes} /></Field>
      </Section>
    </ActionForm>
  );
}
