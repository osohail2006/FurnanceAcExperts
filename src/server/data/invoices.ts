import "server-only";
import { invoiceTotals, lineTotals } from "@/lib/billing";
import { today } from "@/lib/dates";
import { inStock, unitName } from "@/lib/equipment";
import { money } from "@/lib/format";
import { jobHolding } from "@/server/data/equipment";
import { queueForQuickBooks } from "@/server/data/quickbooks";
import { toTrash } from "@/server/data/trash";
import { UserError } from "@/server/errors";
import { nextId, read, transaction, type Db } from "@/server/store";
import type { Invoice, InvoiceLine, Payment } from "@/types";

export const listInvoices = async () => (await read()).invoices;
export const getInvoice = async (id: string) => (await read()).invoices.find((i) => i.id === id) ?? null;
export const getJobInvoice = async (jobId: string) => (await read()).invoices.find((i) => i.jobId === jobId && !i.cancelled) ?? null;

export type InvoiceInput = Pick<Invoice, "jobId" | "issueDate" | "dueDate" | "taxRate"> & { lines: Omit<InvoiceLine, "unitCost">[] };

function find(db: Db, id: string) {
  const invoice = db.invoices.find((i) => i.id === id);
  if (!invoice) throw new UserError("This invoice no longer exists.");
  return invoice;
}

/** Creates the invoice and marks its units as sold as one step: both happen or neither does. */
export const createInvoice = (input: InvoiceInput) =>
  transaction((db) => {
    const job = db.jobs.find((j) => j.id === input.jobId);
    if (!job || job.status === "Cancelled") throw new UserError("Choose a job that isn't cancelled.");
    if (job.status !== "Completed") throw new UserError("Complete the job before you generate its invoice.");
    const existing = db.invoices.find((i) => i.jobId === job.id && !i.cancelled);
    if (existing) throw new UserError(`This job is already on invoice ${existing.id}.`);
    const customer = db.customers.find((c) => c.id === job.customerId);
    if (input.dueDate < input.issueDate) throw new UserError("The due date can't be before the issue date.");
    if (lineTotals(input.lines, input.taxRate).total <= 0) throw new UserError("The invoice total must be more than $0.");

    const id = nextId(db, "INV");
    const used = new Set<string>();
    const lines = input.lines.map((line): InvoiceLine => {
      if (!line.equipmentId) return { ...line, unitCost: 0 };
      const unit = db.equipment.find((e) => e.id === line.equipmentId);
      if (!unit) throw new UserError("Choose equipment from the inventory.");
      if (used.has(unit.id)) throw new UserError(`${unitName(unit)} is on the invoice twice.`);
      if (!inStock(unit)) throw new UserError(`${unitName(unit)} is no longer in stock.`);
      const holder = jobHolding(db, unit.id, job.id);
      if (holder) throw new UserError(`${unitName(unit)} is noted on job ${holder.id}.`);
      used.add(unit.id);
      unit.soldOnInvoice = id;
      unit.customerAddress = customer?.address ?? "";
      const years = job.parts.find((p) => p.equipmentId === unit.id)?.warrantyYears;
      return { ...line, quantity: 1, description: unitName(unit) + (years ? ` · ${years}-year warranty` : ""), unitCost: unit.buyPrice ?? 0 };
    });
    const invoice: Invoice = { ...input, id, customerId: job.customerId, lines, payments: [], cancelled: false, quickbooks: null };
    db.invoices.push(invoice);
    queueForQuickBooks(db, invoice, true);
    return invoice;
  });

export const addPayment = (id: string, payment: Omit<Payment, "id">) =>
  transaction((db) => {
    const invoice = find(db, id);
    if (invoice.cancelled) throw new UserError("This invoice is cancelled, so it can't take payments.", "Record the payment on the job's new invoice.");
    if (payment.date > today()) throw new UserError("The payment date can't be in the future.", "Pick today or an earlier date.");
    if (payment.date < invoice.issueDate) throw new UserError(`The payment date can't be before the invoice was issued (${invoice.issueDate}).`, "Pick the issue date or a later one.");
    const { balance } = invoiceTotals(invoice);
    if (balance <= 0) throw new UserError("This invoice is already paid in full.", "Nothing more is owed, so there's no payment to record.");
    if (payment.amount > balance) throw new UserError(`Only ${money(balance)} is still owed on this invoice.`, `Enter ${money(balance)} or less.`);
    const paymentId = nextId(db, "P");
    invoice.payments.push({ ...payment, id: paymentId });
    queueForQuickBooks(db, invoice);
    return { paymentId, balance: invoiceTotals(invoice).balance };
  });
export const removePayment = (id: string, paymentId: string) =>
  transaction((db) => {
    const invoice = find(db, id);
    const payment = invoice.payments.find((p) => p.id === paymentId);
    if (!payment) throw new UserError("This payment has already been removed.", "Refresh the page to see the current payments.");
    invoice.payments = invoice.payments.filter((p) => p.id !== paymentId);
    queueForQuickBooks(db, invoice);
    return { payment, undo: toTrash(db, { kind: "payment", record: { invoiceId: id, payment } }) };
  });

/**
 * Cancelled invoices stay on file but don't count as revenue, and their units go back into stock
 * (customer address cleared). A unit already given an installation date stays installed.
 */
export const cancelInvoice = (id: string) =>
  transaction((db) => {
    const invoice = find(db, id);
    if (invoice.cancelled) throw new UserError("This invoice is already cancelled.", "Refresh the page to see its current state.");
    if (invoice.payments.length) throw new UserError("This invoice has payments recorded on it.", "Remove its payments first (under Payments on this page), then cancel it.");
    invoice.cancelled = true;
    queueForQuickBooks(db, invoice);
    const units: { id: string; customerAddress: string }[] = [];
    for (const unit of db.equipment) {
      if (unit.soldOnInvoice !== invoice.id) continue;
      units.push({ id: unit.id, customerAddress: unit.customerAddress });
      unit.soldOnInvoice = null;
      unit.customerAddress = "";
    }
    return { units: units.length, undo: toTrash(db, { kind: "invoice", record: { invoiceId: invoice.id, units } }) };
  });
