"use client";
import { useState } from "react";
import { saveAppointment } from "@/actions/appointments";
import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import { Choices, CustomerPicker, DatePick, Section, serviceIcon, type CustomerChoice } from "@/components/forms/controls";
import StatusPill from "@/components/ui/StatusPill";
import { addMinutes, formatLongDate, formatTime, isDateTime } from "@/lib/dates";
import { findClash, type Slot } from "@/lib/schedule";
import { APPOINTMENT_STATUSES, SERVICE_TYPES, type Appointment, type ServiceType, type Technician } from "@/types";

type Props = {
  today: string;
  customers: CustomerChoice[];
  technicians: Pick<Technician, "id" | "name" | "services">[];
  /** Times already booked, used to show who is free. The server checks again on save. */
  booked: Slot[];
  values: Partial<Appointment> & { start: string };
};
const DURATIONS = [30, 60, 90, 120, 180, 240, 360, 480];
const length = (m: number) => (m < 60 ? `${m} min` : `${m / 60} h`);

export default function AppointmentForm({ today, customers, technicians, booked, values }: Props) {
  const [date, setDate] = useState(values.start.slice(0, 10));
  const [time, setTime] = useState(values.start.slice(11, 16));
  const [minutes, setMinutes] = useState(values.minutes ?? 60);
  const [type, setType] = useState<ServiceType>(values.type ?? "Repair");
  const [technicianId, setTechnicianId] = useState(values.technicianId ?? "");

  const start = `${date}T${time}`;
  const people = technicians
    .map((t) => ({ ...t, clash: isDateTime(start) ? findClash(booked, t.id, start, minutes, values.id) : undefined, trained: t.services.includes(type) }))
    .sort((a, b) => Number(!!a.clash) - Number(!!b.clash) || Number(b.trained) - Number(a.trained));

  return (
    <ActionForm
      action={saveAppointment}
      submit={values.id ? "Save changes" : "Book appointment"}
      hidden={{ id: values.id ?? "", leadId: values.leadId ?? "" }}
      summary={(v) => {
        const customer = customers.find((c) => c.id === v.get("customerId"));
        const tech = technicians.find((t) => t.id === technicianId);
        return (
          <>
            <div className="sum-head"><span>{values.id ? `Appointment ${values.id}` : "Appointment"}</span>{v.get("status") && <StatusPill status={v.get("status")} />}</div>
            <div className="sum-when">
              <b>{isDateTime(start) ? formatTime(start) : "--:--"}</b>
              <span>{isDateTime(start) ? `to ${formatTime(addMinutes(start, minutes))} · ${length(minutes)}` : "Pick a time"}</span>
              <small>{date ? formatLongDate(date) : ""}</small>
            </div>
            <div className="sum-who">
              <b className={customer ? undefined : "sum-placeholder"}>{customer?.name ?? "Choose a customer"}</b>
              {customer?.address && <span>{customer.address}</span>}
            </div>
            <div className="sum-sec">
              <div className="sum-line">{serviceIcon(type)}<b>{v.get("service") || type}</b></div>
              <div className="sum-line muted">Technician: {tech?.name ?? "not chosen yet"}</div>
            </div>
          </>
        );
      }}
    >
      <Section n={1} title="Customer">
        <div className="field wide"><span>Customer</span><CustomerPicker customers={customers} defaultValue={values.customerId ?? ""} /></div>
      </Section>
      <Section n={2} title="The work">
        <div className="field wide">
          <span>Service type</span>
          <Choices name="type" label="Service type" look="tiles" value={type} onChange={(t) => setType(t as ServiceType)} options={SERVICE_TYPES.map((t) => ({ value: t, label: t, icon: serviceIcon(t) }))} />
        </div>
        <Field label="Service needed" hint="Optional detail, e.g. AC not cooling upstairs" wide><input name="service" maxLength={200} placeholder="Leave blank to use the service type" defaultValue={values.service} /></Field>
      </Section>
      <Section n={3} title="When">
        <div className="field wide"><span>Date</span><DatePick name="date" today={today} value={date} onChange={setDate} /></div>
        <Field label="Start time"><input name="time" type="time" required step={900} value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        <div className="field wide">
          <span>How long</span>
          <Choices name="minutes" label="Duration" look="chips" value={String(minutes)} onChange={(m) => setMinutes(Number(m))} options={DURATIONS.map((m) => ({ value: String(m), label: length(m) }))} />
        </div>
      </Section>
      <Section n={4} title="Technician" hint="Busy people can't be booked at this time; the server checks again when you save.">
        <div className="field wide">
          <Choices name="technicianId" label="Technician" look="chips" required value={technicianId} onChange={setTechnicianId}
            options={people.map((t) => ({
              value: t.id, label: t.name, avatar: true, dot: t.clash ? "busy" : "free",
              note: t.clash ? `Busy ${formatTime(t.clash.start)} – ${formatTime(addMinutes(t.clash.start, t.clash.minutes))}` : t.trained ? "Available" : `Available · doesn't usually do ${type.toLowerCase()}`,
              disabled: !!t.clash && technicianId !== t.id,
            }))} />
        </div>
      </Section>
      <Section n={5} title="Status & notes">
        <div className="field wide">
          <span>Status</span>
          <Choices name="status" label="Status" look="pills" defaultValue={values.status ?? "Confirmed"} options={APPOINTMENT_STATUSES.filter((s) => values.id || s !== "Cancelled").map((s) => ({ value: s, label: s }))} />
        </div>
        <Field label="Notes (optional)" wide><textarea name="notes" rows={3} maxLength={2000} placeholder="Gate code, parking, what the customer said" defaultValue={values.notes} /></Field>
      </Section>
    </ActionForm>
  );
}
