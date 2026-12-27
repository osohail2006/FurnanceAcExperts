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

type Unit = { id: string; name: string; model: string; cost?: number | null; price?: number | null };
type Props = {
  today: string;
  /** Admin: unit prices, margin and unpaid balances are shown. Data entry gets none of them from the server. */
  withMoney: boolean;
  customers: CustomerChoice[];
  technicians: { id: string; name: string; services: string[]; visits: Record<string, number> }[];
  units: Unit[];
  values: Partial<Job>;
  appointmentId?: string;
};

export default function JobForm({ today, withMoney, customers, technicians, units, values, appointmentId }: Props) {
  const [parts, setParts] = useState((values.parts ?? []).map((p) => p.equipmentId));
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
      hidden={{ id: values.id ?? "", appointmentId: appointmentId ?? "", parts: JSON.stringify(parts.filter(Boolean).map((equipmentId) => ({ equipmentId }))) }}
      summary={(v) => {
        const customer = customers.find((c) => c.id === v.get("customerId"));
        const tech = technicians.find((t) => t.id === v.get("technicianId"));
        const type = v.get("type");
        const charge = Number(v.get("charge")) || 0;
        const chosen = parts.map(unit).filter((u): u is Unit => !!u);
        const total = round2(charge + chosen.reduce((s, u) => s + (u.price ?? 0), 0));
        const cost = round2(chosen.reduce((s, u) => s + (u.cost ?? 0), 0));
        const margin = total > 0 ? Math.round(((total - cost) / total) * 100) : null;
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
              {chosen.map((u) => <SumRow key={u.id} label={u.name} muted={!withMoney}>{withMoney ? (u.price === null || u.price === undefined ? "No price" : money(u.price)) : "on invoice"}</SumRow>)}
            </div>
            {withMoney ? (
              <div className="sum-total">
                <SumRow label="Total" strong>{money(total)}</SumRow>
                {margin !== null && <p className={`sum-margin${margin < 0 ? " bad" : ""}`}>{margin < 0 ? "▼" : "▲"} {Math.abs(margin)}% margin<small> · before tax{chosen.some((u) => u.cost === null) ? ", units without a cost count as $0" : ""}</small></p>}
              </div>
            ) : (
              chosen.length > 0 && <p className="sum-note">{plural(chosen.length, "unit")} priced on the invoice.</p>
            )}
          </>
        );
      }}
    >
      <Section n={1} title="Customer & technician" hint={fromAppointment ? "From the appointment; they can't be changed here." : undefined}>
        <div className="field wide"><span>Customer</span><CustomerPicker customers={customers} defaultValue={values.customerId ?? ""} locked={fromAppointment} /></div>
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
          <Choices name="type" label="Service type" look="tiles" defaultValue={values.type ?? "Repair"} options={SERVICE_TYPES.map((t) => ({ value: t, label: t, icon: serviceIcon(t) }))} />
        </div>
        <Field label="Service provided" hint="Optional detail, e.g. Furnace igniter replaced" wide><input name="service" maxLength={200} placeholder="Leave blank to use the service type" defaultValue={values.service} /></Field>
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
          {parts.map((id, i) => {
            const u = unit(id);
            return (
              <div className={`unit-row pop-in${withMoney ? " priced" : ""}`} key={i}>
                <select aria-label="Unit" required value={id} onChange={(e) => setParts(parts.map((p, n) => (n === i ? e.target.value : p)))}>
                  <option value="" disabled>Choose a unit (model · serial #)</option>
                  {models.map((m) => (
                    <optgroup key={m} label={m}>
                      {units.filter((x) => x.model === m).map((x) => <option key={x.id} value={x.id} disabled={x.id !== id && parts.includes(x.id)}>{x.name}</option>)}
                    </optgroup>
                  ))}
                </select>
                {withMoney && (
                  <>
                    <span className="ur-fig"><small>Cost</small>{u?.cost === null || u?.cost === undefined ? "—" : money(u.cost)}</span>
                    <span className="ur-fig"><small>Price</small>{u?.price === null || u?.price === undefined ? "—" : money(u.price)}</span>
                    <span className={`ur-fig${u && (u.price ?? 0) - (u.cost ?? 0) < 0 ? " bad" : " good"}`}><small>Margin</small>{u ? money(round2((u.price ?? 0) - (u.cost ?? 0))) : "—"}</span>
                  </>
                )}
                <button type="button" className="ur-x" aria-label="Remove unit" onClick={() => setParts(parts.filter((_, n) => n !== i))}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
                </button>
              </div>
            );
          })}
          <button type="button" className="dropzone" disabled={parts.length >= units.length} onClick={() => setParts([...parts, ""])}>
            <b>+ Add a unit from stock</b>
            <small>{units.length ? `${plural(units.length - parts.length, "unit")} available · it leaves stock when the invoice is generated` : "No units in stock right now"}</small>
          </button>
        </fieldset>
      </Section>

      <Section n={5} title="Notes">
        <Field label="Notes (optional)" wide><textarea name="notes" rows={3} maxLength={2000} placeholder="Anything the technician or office should know" defaultValue={values.notes} /></Field>
      </Section>
    </ActionForm>
  );
}
