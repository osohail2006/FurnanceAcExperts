"use client";
import Link from "next/link";
import type { Column } from "@/components/ui/DataTable";
import RecordsTable from "@/components/ui/RecordsTable";
import StatusPill from "@/components/ui/StatusPill";
import { formatDate } from "@/lib/dates";
import { LEAD_STATUSES, LOST_REASONS } from "@/types";

export type LeadRow = {
  id: string; date: string; who: string; phone: string; type: string; need: string; source: string; status: string;
  followUpOn: string | null; lostReason: string | null; closedOn: string | null; jobId: string | null; lastNote: string;
};
const day = (d: string | null) => (d ? formatDate(d) : "—");

/** Every call, or with `lost` only the ones that didn't become a job (with the reason instead of the status). */
export default function LeadsView({ leads, today, lost, initialStatus }: { leads: LeadRow[]; today: string; lost?: boolean; initialStatus?: string }) {
  const callBack: Column<LeadRow> = {
    header: lost ? "Try again on" : "Call back", sort: (l) => l.followUpOn ?? (lost ? "" : "9"),
    cell: (l) => (l.followUpOn ? <span className={l.followUpOn <= today ? "warn" : undefined}>{l.followUpOn === today ? "Today" : formatDate(l.followUpOn)}</span> : "—"),
  };
  const columns: Column<LeadRow>[] = [
    { header: "Caller", card: "title", cell: (l) => <b>{l.who}</b>, sort: (l) => l.who },
    { header: "Phone", card: "side2", cell: (l) => (l.phone ? <a className="link" href={`tel:${l.phone}`}>{l.phone}</a> : "—") },
    { header: "Needs", card: "sub", cell: (l) => l.need || l.type, sort: (l) => l.need || l.type },
    { header: "Type", cell: (l) => l.type, sort: (l) => l.type },
    { header: "Lead source", cell: (l) => l.source || "—", sort: (l) => l.source },
    { header: "Called", card: "sub", cell: (l) => day(l.date), sort: (l) => `${l.date}|${l.id.slice(2).padStart(8, "0")}` },
    ...(lost
      ? [
          { header: "Reason", card: "side", cell: (l: LeadRow) => <span className="pill pill-n">{l.lostReason}</span>, sort: (l: LeadRow) => l.lostReason ?? "" } as Column<LeadRow>,
          callBack,
          { header: "Last note", cell: (l: LeadRow) => <span className="clamp" title={l.lastNote}>{l.lastNote || "—"}</span> },
        ]
      : [
          { header: "Status", card: "side", cell: (l: LeadRow) => <StatusPill status={l.status} />, sort: (l: LeadRow) => l.status } as Column<LeadRow>,
          callBack,
          { header: "Job", cell: (l: LeadRow) => (l.jobId ? <Link className="link" href={`/jobs/${l.jobId}`}>{l.jobId}</Link> : "—"), sort: (l: LeadRow) => l.jobId ?? "" },
        ]),
  ];
  return (
    <RecordsTable
      rows={leads}
      columns={columns}
      search={(l) => `${l.who} ${l.phone} ${l.need} ${l.source} ${l.lostReason ?? ""} ${l.lastNote}`}
      placeholder="Search name, phone or need"
      noun={lost ? ["person", "people"] : ["call", "calls"]}
      pills={lost
        ? { options: LOST_REASONS.filter((r) => leads.some((l) => l.lostReason === r)), value: (l) => l.lostReason ?? "" }
        : { options: LEAD_STATUSES, value: (l) => l.status, initial: LEAD_STATUSES.find((s) => s === initialStatus) }}
      selects={[{ label: "Lead source", value: (l) => l.source || "—" }]}
      initialSort={{ header: "Called", desc: true }}
      rowHref={(l) => `/leads/${l.id}`}
    />
  );
}
