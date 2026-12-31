"use client";
import Link from "next/link";
import RecordsTable from "@/components/ui/RecordsTable";
import StatusPill from "@/components/ui/StatusPill";
import { formatDate } from "@/lib/dates";
import { money } from "@/lib/format";
import { JOB_STATUSES } from "@/types";

export type JobRow = {
  id: string; customer: string; service: string; type: string; technician: string; date: string; status: string; charge: number;
  /** Invoice status, admin only. */
  billing?: string;
};

export default function JobsView({ jobs }: { jobs: JobRow[] }) {
  const finance = jobs.some((j) => j.billing);
  return (
    <RecordsTable
      rows={jobs}
      search={(j) => `${j.id} ${j.customer} ${j.service} ${j.technician}`}
      placeholder="Search job, customer or service"
      pills={{ options: JOB_STATUSES, value: (j) => j.status }}
      selects={[
        { label: "Type", value: (j) => j.type },
        { label: "Technician", value: (j) => j.technician },
        ...(finance ? [{ label: "Billing", value: (j: JobRow) => j.billing ?? "" }] : []),
      ]}
      initialSort={{ header: "Date", desc: true }}
      rowHref={(j) => `/jobs/${j.id}`}
      columns={[
        { header: "Job", cell: (j) => <Link className="link" href={`/jobs/${j.id}`}>{j.id}</Link>, sort: (j) => j.id },
        { header: "Customer", card: "title", cell: (j) => <b>{j.customer}</b>, sort: (j) => j.customer },
        { header: "Service", card: "sub", cell: (j) => j.service, sort: (j) => j.service },
        { header: "Type", cell: (j) => j.type, sort: (j) => j.type },
        { header: "Technician", card: "sub", cell: (j) => j.technician, sort: (j) => j.technician },
        { header: "Date", card: "sub", cell: (j) => formatDate(j.date), sort: (j) => j.date },
        { header: "Status", card: "side", cell: (j) => <StatusPill status={j.status} />, sort: (j) => j.status },
        { header: "Charge", cell: (j) => money(j.charge), sort: (j) => j.charge, num: true },
        ...(finance ? [{ header: "Billing", card: "side2" as const, cell: (j: JobRow) => <StatusPill status={j.billing ?? ""} />, sort: (j: JobRow) => j.billing ?? "" }] : []),
      ]}
    />
  );
}
