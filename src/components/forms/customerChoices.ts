import "server-only";
import { invoiceTotals } from "@/lib/billing";
import { formatDate } from "@/lib/dates";
import { listCustomers } from "@/server/data/customers";
import { listInvoices } from "@/server/data/invoices";
import { listJobs } from "@/server/data/jobs";
import type { CustomerChoice } from "@/components/forms/controls";

/**
 * Customers for the customer search box: name, address, phone and their latest job.
 * `withMoney` adds what they still owe; leave it off for data entry (it reaches the browser).
 */
export async function customerChoices(withMoney: boolean): Promise<CustomerChoice[]> {
  const [customers, jobs, invoices] = await Promise.all([listCustomers(), listJobs(), withMoney ? listInvoices() : Promise.resolve([])]);
  const last = new Map<string, { service: string; date: string }>();
  for (const j of jobs) {
    if (j.status === "Cancelled") continue;
    const seen = last.get(j.customerId);
    if (!seen || j.date > seen.date) last.set(j.customerId, { service: j.service, date: j.date });
  }
  const due = new Map<string, number>();
  for (const inv of invoices) {
    const { balance } = invoiceTotals(inv);
    if (balance > 0) due.set(inv.customerId, (due.get(inv.customerId) ?? 0) + balance);
  }
  return customers
    .map((c) => {
      const l = last.get(c.id);
      return { id: c.id, name: c.name, address: c.address, phone: c.phone, last: l ? `${l.service} · ${formatDate(l.date)}` : undefined, ...(withMoney ? { due: due.get(c.id) } : {}) };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
