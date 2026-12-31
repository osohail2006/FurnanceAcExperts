"use client";
import Link from "next/link";
import RecordsTable from "@/components/ui/RecordsTable";
import StatusPill from "@/components/ui/StatusPill";
import { formatDate } from "@/lib/dates";
import { money } from "@/lib/format";

export type InvoiceRow = { id: string; customer: string; jobId: string; issueDate: string; dueDate: string; total: number; paid: number; balance: number; status: string; quickbooks?: string };
const STATUSES = ["Unpaid", "Partly paid", "Overdue", "Paid", "Cancelled"];

export default function InvoicesView({ invoices, initialStatus }: { invoices: InvoiceRow[]; initialStatus?: string }) {
  const connected = invoices.some((i) => i.quickbooks);
  return (
    <RecordsTable
      rows={invoices}
      search={(i) => `${i.id} ${i.jobId} ${i.customer}`}
      placeholder="Search invoice, job or customer"
      pills={{ options: STATUSES, value: (i) => i.status, initial: initialStatus && STATUSES.includes(initialStatus) ? initialStatus : undefined }}
      selects={[{ label: "Customer", value: (i) => i.customer }, ...(connected ? [{ label: "QuickBooks", value: (i: InvoiceRow) => i.quickbooks ?? "" }] : [])]}
      initialSort={{ header: "Issued", desc: true }}
      rowHref={(i) => `/invoices/${i.id}`}
      columns={[
        { header: "Invoice", card: "sub", cell: (i) => <Link className="link" href={`/invoices/${i.id}`}>{i.id}</Link>, sort: (i) => i.id },
        { header: "Customer", card: "title", cell: (i) => <b>{i.customer}</b>, sort: (i) => i.customer },
        { header: "Job", cell: (i) => <Link className="link" href={`/jobs/${i.jobId}`}>{i.jobId}</Link>, sort: (i) => i.jobId },
        { header: "Issued", cell: (i) => formatDate(i.issueDate), sort: (i) => i.issueDate },
        { header: "Due", card: "sub", cell: (i) => <><span className="card-only">Due </span>{formatDate(i.dueDate)}</>, sort: (i) => i.dueDate },
        { header: "Status", card: "side", cell: (i) => <StatusPill status={i.status} />, sort: (i) => i.status },
        { header: "Total", cell: (i) => money(i.total), sort: (i) => i.total, num: true },
        { header: "Paid", cell: (i) => money(i.paid), sort: (i) => i.paid, num: true },
        { header: "Remaining", card: "side2", cell: (i) => <><b className="table-only">{money(i.balance)}</b><span className="card-only">{i.balance > 0 ? <b>{money(i.balance)} due</b> : money(i.total)}</span></>, sort: (i) => i.balance, num: true },
        ...(connected ? [{ header: "QuickBooks", cell: (i: InvoiceRow) => <span className={`qb-dot q-${(i.quickbooks ?? "").toLowerCase().replace(/ /g, "-")}`}>{i.quickbooks}</span>, sort: (i: InvoiceRow) => i.quickbooks ?? "" }] : []),
      ]}
    />
  );
}
