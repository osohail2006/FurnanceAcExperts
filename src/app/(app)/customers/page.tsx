import Link from "next/link";
import CustomersView, { type CustomerRow } from "@/components/customers/CustomersView";
import PageHeader from "@/components/layout/PageHeader";
import { invoiceStatus, invoiceTotals, sum } from "@/lib/billing";
import { today as getToday } from "@/lib/dates";
import { nameFinder } from "@/lib/names";
import { can } from "@/lib/permissions";
import { requirePage } from "@/server/auth";
import { listCustomers } from "@/server/data/customers";
import { listInvoices } from "@/server/data/invoices";
import { listJobs } from "@/server/data/jobs";
import { listTechnicians } from "@/server/data/technicians";
import { listWarranties } from "@/server/data/warranties";
import type { Invoice, Job } from "@/types";

export default async function CustomersPage({ searchParams }: { searchParams: { id?: string } }) {
  const user = await requirePage("records");
  const finance = can(user.role, "finance");
  const [customers, jobs, technicians, invoices, warranties] = await Promise.all([listCustomers(), listJobs(), listTechnicians(), finance ? listInvoices() : [], listWarranties()]);
  const unitsBy = groupBy(warranties, (w) => w.customerId);
  const technician = nameFinder(technicians);
  const today = getToday();
  const jobsBy = groupBy(jobs, (j) => j.customerId);
  const invoicesBy = groupBy(invoices, (i) => i.customerId);

  const rows = customers.map((c): CustomerRow => {
    const history = (jobsBy.get(c.id) ?? []).sort((a, b) => b.date.localeCompare(a.date));
    const row: CustomerRow = {
      ...c,
      units: (unitsBy.get(c.id) ?? []).map((w) => ({ id: w.unitId, name: w.unit, until: w.terminatedOn ?? w.until, status: w.status })),
      history: history.map((j: Job) => ({ id: j.id, service: j.service, date: j.date, technician: technician(j.technicianId), charge: j.charge, status: j.status })),
    };
    if (finance) {
      const mine = (invoicesBy.get(c.id) ?? []).sort((a, b) => b.issueDate.localeCompare(a.issueDate));
      row.billing = {
        billed: sum(mine.filter((i: Invoice) => !i.cancelled), (i) => invoiceTotals(i).total),
        balance: sum(mine, (i) => invoiceTotals(i).balance),
        invoices: mine.map((i) => ({ id: i.id, date: i.issueDate, total: invoiceTotals(i).total, status: invoiceStatus(i, today) })),
      };
    }
    return row;
  });

  return (
    <>
      <PageHeader eyebrow="CUSTOMER RECORDS" title="Customers" subtitle="Select a customer to see every service they have had." action={{ label: "+ Add customer", href: "/customers/new" }}>
        <a className="btn ghost" href="/export/customers" download>Export</a>
        <Link className="btn ghost" href="/customers/import">Import</Link>
      </PageHeader>
      <CustomersView key={searchParams.id} customers={rows} initialId={searchParams.id} />
    </>
  );
}

function groupBy<T>(rows: T[], key: (row: T) => string) {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const list = map.get(key(row));
    if (list) list.push(row);
    else map.set(key(row), [row]);
  }
  return map;
}
