import "server-only";
import { invoiceStatus, invoiceTotals, round2, sum } from "@/lib/billing";
import { addMonths, monthStart } from "@/lib/dates";
import { inStock, needsWarranty, unitStatus } from "@/lib/equipment";
import { read } from "@/server/store";
import { SERVICE_TYPES } from "@/types";

/** Net revenue = invoices issued in the period, before tax, cancelled ones excluded (paid or not). */
export async function periodSummary(from: string, to: string) {
  const db = await read();
  const within = (date: string) => date >= from && date <= to;
  const live = db.invoices.filter((i) => !i.cancelled);
  const done = db.jobs.filter((j) => j.status === "Completed" && within(j.date));
  return {
    revenue: sum(live.filter((i) => within(i.issueDate)), (i) => invoiceTotals(i).subtotal),
    invoices: live.filter((i) => within(i.issueDate)).length,
    /** Money received in the period, whichever invoice it was for. */
    collected: sum(live.flatMap((i) => i.payments).filter((p) => within(p.date)), (p) => p.amount),
    jobsCompleted: done.length,
    serviceMix: SERVICE_TYPES.map((type) => ({ label: type, jobs: done.filter((j) => j.type === type).length })),
  };
}

/** Net revenue for each of the last `months` months. */
export async function monthlyRevenue(today: string, months = 6) {
  const db = await read();
  const rows = Array.from({ length: months }, (_, i) => ({ month: monthStart(addMonths(today, i - months + 1)), revenue: 0 }));
  const byMonth = new Map(rows.map((r) => [r.month.slice(0, 7), r]));
  for (const invoice of db.invoices) {
    const row = !invoice.cancelled && byMonth.get(invoice.issueDate.slice(0, 7));
    if (row) row.revenue += invoiceTotals(invoice).subtotal;
  }
  return rows.map((r) => ({ month: r.month, revenue: round2(r.revenue) }));
}

/** Calls received in the period and what became of them. `rate` is the landed share of the calls already decided. */
export async function leadSummary(from: string, to: string) {
  const leads = (await read()).leads.filter((l) => l.date >= from && l.date <= to);
  const landed = leads.filter((l) => l.status === "Landed").length;
  const lost = leads.filter((l) => l.status === "Not landed").length;
  return { calls: leads.length, landed, lost, open: leads.length - landed - lost, rate: landed + lost ? Math.round((landed / (landed + lost)) * 100) : null };
}
/** Open calls whose call-back day has come. */
export const callsToReturn = async (today: string) =>
  (await read()).leads.filter((l) => l.status === "New" || (l.status === "Follow up" && (!l.followUpOn || l.followUpOn <= today))).length;

/** Everything still owed, largest first. */
export async function openDues(today: string) {
  const db = await read();
  const names = new Map(db.customers.map((c) => [c.id, c.name]));
  return db.invoices
    .map((i) => ({ id: i.id, customerId: i.customerId, dueDate: i.dueDate, balance: invoiceTotals(i).balance, status: invoiceStatus(i, today), customer: names.get(i.customerId) ?? "" }))
    .filter((d) => d.balance > 0)
    .sort((a, b) => b.balance - a.balance);
}

/** Completed jobs with no active invoice. */
export async function uninvoicedJobs() {
  const db = await read();
  const invoiced = new Set(db.invoices.filter((i) => !i.cancelled).map((i) => i.jobId));
  return db.jobs.filter((j) => j.status === "Completed" && !invoiced.has(j.id));
}

/** Counts for the inventory and the overview. */
export async function stockSummary() {
  const units = (await read()).equipment;
  return {
    total: units.length,
    inStock: units.filter(inStock).length,
    sold: units.filter((e) => unitStatus(e) === "Sold").length,
    installed: units.filter((e) => unitStatus(e) === "Installed").length,
    warrantyMissing: units.filter(needsWarranty).length,
  };
}
