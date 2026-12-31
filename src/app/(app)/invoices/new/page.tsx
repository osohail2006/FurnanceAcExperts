import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import InvoiceForm from "@/components/invoices/InvoiceForm";
import PageHeader from "@/components/layout/PageHeader";
import DataTable from "@/components/ui/DataTable";
import { business } from "@/config/business";
import { addDays, formatDate, today as getToday } from "@/lib/dates";
import { inStock, unitName } from "@/lib/equipment";
import { money } from "@/lib/format";
import { nameFinder } from "@/lib/names";
import { requirePage } from "@/server/auth";
import { listCustomers } from "@/server/data/customers";
import { listEquipment } from "@/server/data/equipment";
import { getJobInvoice, listInvoices } from "@/server/data/invoices";
import { getJob, listJobs } from "@/server/data/jobs";
import { uninvoicedJobs } from "@/server/data/reports";

export default async function NewInvoicePage({ searchParams }: { searchParams: { job?: string } }) {
  await requirePage("finance");
  const customers = await listCustomers();
  const customer = nameFinder(customers);

  if (!searchParams.job) {
    const jobs = (await uninvoicedJobs()).sort((a, b) => b.date.localeCompare(a.date));
    return (
      <>
        <PageHeader crumbs={[{ label: "Invoices", href: "/invoices" }, { label: "New invoice" }]} title="New invoice" subtitle="Choose the completed job to invoice." />
        <div className="cd">
          <DataTable rows={jobs} empty="Every completed job has been invoiced." columns={[
            { header: "Job", card: "sub", cell: (j) => <Link className="link" href={`/jobs/${j.id}`}>{j.id}</Link> },
            { header: "Customer", card: "title", cell: (j) => <b>{customer(j.customerId)}</b> },
            { header: "Service", card: "sub", cell: (j) => j.service },
            { header: "Date", card: "side2", cell: (j) => formatDate(j.date) },
            { header: "Charge", card: "side", cell: (j) => money(j.charge), num: true },
            { header: "Action", card: "sub", cell: (j) => <Link className="link" href={`/invoices/new?job=${j.id}`}>Invoice this job →</Link> },
          ]} />
        </div>
      </>
    );
  }

  const job = await getJob(searchParams.job);
  if (!job) notFound();
  const existing = await getJobInvoice(job.id);
  if (existing) redirect(`/invoices/${existing.id}`);
  if (job.status !== "Completed") {
    return (
      <>
        <PageHeader back={{ href: "/invoices", label: "Invoices" }} eyebrow="BILLING" title="New invoice" subtitle={`${customer(job.customerId)} · ${job.service} · ${job.id}`} />
        <div className="cd narrow">
          <p>{job.status === "Cancelled" ? "Cancelled jobs can't be invoiced." : `This job is ${job.status.toLowerCase()}. Complete the job before you generate its invoice.`}</p>
          <Link className="btn ghost" href={`/jobs/${job.id}`}>Back to job {job.id}</Link>
        </div>
      </>
    );
  }
  const [equipment, jobs, invoices] = await Promise.all([listEquipment(), listJobs(), listInvoices()]);
  const today = getToday();
  // Units this invoice may use: in stock and not noted on another open job.
  const invoiced = new Set(invoices.filter((i) => !i.cancelled).map((i) => i.jobId));
  const held = new Set(jobs.filter((j) => j.id !== job.id && j.status !== "Cancelled" && !invoiced.has(j.id)).flatMap((j) => j.parts.map((p) => p.equipmentId)));
  const units = equipment
    .filter((e) => inStock(e) && !held.has(e.id))
    .map((e) => ({ id: e.id, name: unitName(e), sellPrice: e.sellPrice }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const lines = [
    { equipmentId: null, description: `${job.service} – labour`, quantity: 1, unitPrice: job.charge },
    ...job.parts.map((p) => {
      const unit = units.find((u) => u.id === p.equipmentId);
      return { equipmentId: p.equipmentId, description: unit?.name ?? "", quantity: 1, unitPrice: unit?.sellPrice ?? 0 };
    }),
  ];
  return (
    <>
      <PageHeader crumbs={[{ label: "Invoices", href: "/invoices" }, { label: "New invoice" }]} title="New invoice" subtitle={`${customer(job.customerId)} · ${job.service} · ${job.id}`} />
      <InvoiceForm jobId={job.id} units={units} initialLines={lines} issueDate={today} dueDate={addDays(today, business.paymentTermsDays)} taxRate={business.defaultTaxRate}
        billTo={{ name: customer(job.customerId), address: customers.find((c) => c.id === job.customerId)?.address ?? "" }} job={{ id: job.id, service: job.service }} businessName={business.name} />
    </>
  );
}
