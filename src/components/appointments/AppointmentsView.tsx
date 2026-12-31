"use client";
import Link from "next/link";
import RecordsTable from "@/components/ui/RecordsTable";
import StatusPill from "@/components/ui/StatusPill";
import { googleCalendarUrl } from "@/lib/calendar";
import { formatDateTime } from "@/lib/dates";
import { visitMessage, whatsappUrl } from "@/lib/whatsapp";
import { visitOf, type AppointmentRow } from "@/components/appointments/visit";
import { APPOINTMENT_STATUSES } from "@/types";

export default function AppointmentsView({ appointments }: { appointments: AppointmentRow[] }) {
  return (
    <RecordsTable
      rows={appointments}
      search={(a) => `${a.id} ${a.customer} ${a.service} ${a.technician}`}
      placeholder="Search customer, service or technician"
      pills={{ options: APPOINTMENT_STATUSES, value: (a) => a.status }}
      selects={[{ label: "Technician", value: (a) => a.technician }]}
      initialSort={{ header: "Date & time", desc: true }}
      rowHref={(a) => `/appointments/${a.id}/edit`}
      columns={[
        { header: "ID", cell: (a) => <Link className="link" href={`/appointments/${a.id}/edit`}>{a.id}</Link>, sort: (a) => a.id },
        { header: "Customer", card: "title", cell: (a) => <b>{a.customer}</b>, sort: (a) => a.customer },
        { header: "Service", card: "sub", cell: (a) => a.service, sort: (a) => a.service },
        { header: "Technician", card: "sub", cell: (a) => a.technician, sort: (a) => a.technician },
        { header: "Date & time", card: "sub", cell: (a) => formatDateTime(a.start), sort: (a) => a.start },
        { header: "Status", card: "side", cell: (a) => <StatusPill status={a.status} />, sort: (a) => a.status },
        { header: "Job", cell: (a) => a.jobId ? <Link className="link" href={`/jobs/${a.jobId}`}>{a.jobId}</Link> : a.status === "Cancelled" ? "—" : <Link className="link" href={`/jobs/new?appointment=${a.id}`}>Create job</Link> },
        { header: "WhatsApp", cell: (a) => a.status === "Cancelled" ? "—" : <a className="link" href={whatsappUrl(a.techPhone, visitMessage(a.technician, visitOf(a)))} target="_blank" rel="noreferrer" title={`Send the details to ${a.technician}`}>Send ↗</a> },
        { header: "Google Calendar", cell: (a) => a.status === "Cancelled" ? "—" : <a className="link" href={googleCalendarUrl(a, { name: a.customer, phone: a.phone, address: a.address }, a.technician)} target="_blank" rel="noreferrer">Add ↗</a> },
      ]}
    />
  );
}
