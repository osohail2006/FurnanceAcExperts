import "server-only";
import { invoiceStatus, invoiceTotals, round2, sum } from "@/lib/billing";
import { addMonths, monthEnd, monthStart } from "@/lib/dates";
import { inStock, needsWarranty, unitStatus } from "@/lib/equipment";
import { read } from "@/server/store";
import { SERVICE_TYPES } from "@/types";

/**
 * Revenue  = invoices issued in the period, before tax, cancelled ones excluded (paid or not).
 * Expenses = buy price of the equipment on those invoices + recorded expenses.
 * Buying stock is not an expense until it is sold, so nothing is counted twice.
 */
export async function periodSummary(from: string, to: string) {
  const db = await read();
  const within = (date: string) => date >= from && date <= to;
  const totals = db.invoices.filter((i) => !i.cancelled && within(i.issueDate)).map(invoiceTotals);
  const revenue = sum(totals, (t) => t.subtotal);
  const equipmentCost = sum(totals, (t) => t.cost);
  const running = sum(db.expenses.filter((e) => within(e.date)), (e) => e.amount);
  const expenses = round2(equipmentCost + running);
  const done = db.jobs.filter((j) => j.status === "Completed" && within(j.date));
  return {
    revenue, equipmentCost, running, expenses,
    profit: round2(revenue - expenses),
    jobsCompleted: done.length,
    serviceMix: SERVICE_TYPES.map((type) => ({ label: type, jobs: done.filter((j) => j.type === type).length })),
  };
}

/** Revenue and expenses for each of the last `months` months, reading the data once. */
export async function monthlyPerformance(today: string, months = 6) {
  const db = await read();
  const starts = Array.from({ length: months }, (_, i) => monthStart(addMonths(today, i - months + 1)));
  const rows = starts.map((month) => ({ month, end: monthEnd(month), revenue: 0, expenses: 0 }));
  const bucket = (date: string) => rows.find((r) => date >= r.month && date <= r.end);
  for (const invoice of db.invoices) {
    const row = !invoice.cancelled && bucket(invoice.issueDate);
    if (!row) continue;
    const t = invoiceTotals(invoice);
    row.revenue += t.subtotal;
    row.expenses += t.cost;
  }
  for (const expense of db.expenses) {
    const row = bucket(expense.date);
    if (row) row.expenses += expense.amount;
  }
  return rows.map((r) => ({ month: r.month, revenue: round2(r.revenue), expenses: round2(r.expenses) }));
}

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

/** Counts for the inventory and the overview. Stock value uses the optional buy price. */
export async function stockSummary() {
  const units = (await read()).equipment;
  const stock = units.filter(inStock);
  return {
    total: units.length,
    inStock: stock.length,
    sold: units.filter((e) => unitStatus(e) === "Sold").length,
    installed: units.filter((e) => unitStatus(e) === "Installed").length,
    warrantyMissing: units.filter(needsWarranty).length,
    stockValue: sum(stock, (e) => e.buyPrice ?? 0),
    unpriced: stock.filter((e) => e.buyPrice === null).length,
  };
}

/** One row per unit sold on an active invoice, with its serial number and the profit on it. Newest first. */
export async function soldEquipment() {
  const db = await read();
  const units = new Map(db.equipment.map((e) => [e.id, e]));
  const customers = new Map(db.customers.map((c) => [c.id, c.name]));
  const rows: { unitId: string; model: string; serial: string; invoiceId: string; customer: string; date: string; units: number; cost: number; revenue: number; profit: number }[] = [];
  for (const invoice of db.invoices.filter((i) => !i.cancelled)) {
    for (const line of invoice.lines) {
      if (!line.equipmentId) continue;
      const unit = units.get(line.equipmentId);
      const cost = round2(line.quantity * line.unitCost);
      const revenue = round2(line.quantity * line.unitPrice);
      rows.push({
        unitId: line.equipmentId,
        model: unit?.model.trim() || line.description.split(" · ")[0] || "No model #",
        serial: unit?.serial || "",
        invoiceId: invoice.id,
        customer: customers.get(invoice.customerId) ?? "",
        date: invoice.issueDate,
        units: line.quantity,
        cost,
        revenue,
        profit: round2(revenue - cost),
      });
    }
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date) || a.model.localeCompare(b.model, undefined, { numeric: true }));
}
