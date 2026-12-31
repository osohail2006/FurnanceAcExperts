"use client";
import YearDots from "@/components/maintenance/YearDots";
import RecordsTable from "@/components/ui/RecordsTable";
import StatusPill from "@/components/ui/StatusPill";
import { formatDate } from "@/lib/dates";
import { WARRANTY_STATUSES, type WarrantyStatus, type YearState } from "@/lib/warranty";
import { serviceReminder, whatsappUrl } from "@/lib/whatsapp";

export type WarrantyRow = {
  id: string; unit: string; customer: string; phone: string; start: string; years: number; until: string; status: WarrantyStatus;
  states: YearState[]; dueBy: string | null; servicedOn: string | null; missedInARow: number;
};

/** Most urgent first; each row opens the unit's warranty and service history. */
export default function MaintenanceView({ rows, initialStatus }: { rows: WarrantyRow[]; initialStatus?: string }) {
  return (
    <RecordsTable
      rows={rows}
      search={(w) => `${w.customer} ${w.unit} ${w.phone}`}
      placeholder="Search customer, model or serial"
      noun={["unit", "units"]}
      pills={{ options: WARRANTY_STATUSES, value: (w) => w.status, initial: WARRANTY_STATUSES.find((s) => s === initialStatus) }}
      initialSort={{ header: "Status", desc: false }}
      rowHref={(w) => `/maintenance/${w.id}`}
      columns={[
        { header: "Customer", card: "title", cell: (w) => <b>{w.customer}</b>, sort: (w) => w.customer },
        { header: "Unit", card: "sub", cell: (w) => w.unit, sort: (w) => w.unit },
        { header: "Installed", cell: (w) => formatDate(w.start), sort: (w) => w.start },
        { header: "Warranty", cell: (w) => <span>{w.years} {w.years === 1 ? "year" : "years"}<br /><small>until {formatDate(w.until)}</small></span>, sort: (w) => w.until },
        { header: "Yearly services", card: "sub", cell: (w) => <YearDots states={w.states} /> },
        { header: "This year", card: "sub", cell: (w) => (w.servicedOn ? `Done ${formatDate(w.servicedOn)}` : w.dueBy ? `Due by ${formatDate(w.dueBy)}` : "—"), sort: (w) => w.dueBy ?? "9" },
        { header: "Missed in a row", cell: (w) => w.missedInARow || "—", sort: (w) => w.missedInARow, num: true },
        { header: "Status", card: "side", cell: (w) => <StatusPill status={w.status} />, sort: (w) => `${WARRANTY_STATUSES.indexOf(w.status)}|${w.dueBy ?? "9"}` },
        { header: "Reminder", cell: (w) => (w.dueBy && !w.servicedOn ? <a className="link" href={whatsappUrl(w.phone, serviceReminder(w.customer, w.unit, formatDate(w.dueBy)))} target="_blank" rel="noreferrer">WhatsApp ↗</a> : "—") },
      ]}
    />
  );
}
