import "server-only";
import { randomBytes } from "crypto";
import { invoiceTotals } from "@/lib/billing";
import { inStock, unitName } from "@/lib/equipment";
import { money } from "@/lib/format";
import { attachCalls } from "@/server/data/calls";
import { queueForQuickBooks } from "@/server/data/quickbooks";
import { UserError } from "@/server/errors";
import { read, transaction, type Db } from "@/server/store";
import type { TrashItem } from "@/types";

/** How long Undo stays possible. The toast offering it is gone long before. */
const KEEP_MS = 10 * 60_000;

type NewItem = TrashItem extends infer T ? (T extends TrashItem ? Omit<T, "token" | "expires"> : never) : never;

/** Keeps a copy of what is being deleted or changed (call inside the same transaction) and returns what the Undo button sends back (see actions/undo.ts). */
export function toTrash(db: Db, item: NewItem): string {
  const now = Date.now();
  db.trash = db.trash.filter((t) => t.expires > now);
  const token = randomBytes(12).toString("base64url");
  db.trash.push({ ...item, token, expires: now + KEEP_MS } as TrashItem);
  return `trash:${token}`;
}

export const trashKind = async (token: string) => (await read()).trash.find((t) => t.token === token && t.expires > Date.now())?.kind ?? null;

const tooLate = () => new UserError("This can no longer be undone.", "Undo works for 10 minutes. After that, add it again by hand.");

/** Puts a trashed record back. Throws a UserError, changing nothing, if that is no longer possible. Returns the toast title. */
export const restore = (token: string) =>
  transaction((db): string => {
    const item = db.trash.find((t) => t.token === token);
    if (!item || item.expires < Date.now()) throw tooLate();
    db.trash = db.trash.filter((t) => t !== item);

    switch (item.kind) {
      case "calls": {
        const was = new Map(item.record.map((r) => [r.id, r]));
        for (const c of db.phone.calls) {
          const r = was.get(c.id);
          if (r) Object.assign(c, { state: r.state, leadId: r.leadId });
        }
        if (item.unignore) db.phone.ignored = db.phone.ignored.filter((n) => n.number !== item.unignore);
        return "Back in the calls to review";
      }
      case "customer": {
        if (!db.customers.some((c) => c.id === item.record.id)) db.customers.push(item.record);
        return `${item.record.name} is back`;
      }
      case "lead": {
        if (!db.leads.some((l) => l.id === item.record.id)) db.leads.push(item.record);
        attachCalls(db, item.record, true);
        return `${item.record.name || item.record.phone} is back in the calls`;
      }
      case "service": {
        if (!db.equipment.some((e) => e.id === item.record.equipmentId)) throw new UserError("The unit has been deleted since, so its service can't be put back.");
        if (!db.services.some((s) => s.id === item.record.id)) db.services.push(item.record);
        return "Yearly service is back";
      }
      case "unit": {
        const serial = item.record.serial.trim().toLowerCase();
        if (serial && db.equipment.some((e) => e.id !== item.record.id && e.serial.trim().toLowerCase() === serial))
          throw new UserError(`Serial # ${item.record.serial} has been added again since it was deleted.`, "Open the unit with that serial # in Inventory instead.");
        if (!db.equipment.some((e) => e.id === item.record.id)) db.equipment.push(item.record);
        return `${unitName(item.record)} is back in the inventory`;
      }
      case "payment": {
        const invoice = db.invoices.find((i) => i.id === item.record.invoiceId);
        if (!invoice || invoice.cancelled) throw new UserError(`Invoice ${item.record.invoiceId} has been cancelled since, so the payment can't go back on it.`, "Record the payment on the new invoice instead.");
        const { balance } = invoiceTotals(invoice);
        if (item.record.payment.amount > balance)
          throw new UserError(`Only ${money(balance)} is owed on invoice ${invoice.id} now, less than the ${money(item.record.payment.amount)} payment.`, "Record the payment again with the right amount.");
        if (!invoice.payments.some((p) => p.id === item.record.payment.id)) invoice.payments.push(item.record.payment);
        queueForQuickBooks(db, invoice);
        return `Payment of ${money(item.record.payment.amount)} is back on invoice ${invoice.id}`;
      }
      case "invoice": {
        const invoice = db.invoices.find((i) => i.id === item.record.invoiceId);
        if (!invoice) throw tooLate();
        if (!invoice.cancelled) return `Invoice ${invoice.id} is active`;
        const other = db.invoices.find((i) => i.jobId === invoice.jobId && !i.cancelled);
        if (other) throw new UserError(`Job ${invoice.jobId} already has a new invoice, ${other.id}.`, `Cancel ${other.id} first if you want this one back.`);
        for (const { id } of item.record.units) {
          const unit = db.equipment.find((e) => e.id === id);
          if (!unit) throw new UserError("A unit on this invoice has been deleted since.", "Generate a new invoice for the job instead.");
          if (!inStock(unit) || db.jobs.some((j) => j.id !== invoice.jobId && j.status !== "Cancelled" && j.parts.some((p) => p.equipmentId === id) && !db.invoices.some((i) => i.jobId === j.id && !i.cancelled)))
            throw new UserError(`${unitName(unit)} has been used elsewhere since.`, "Generate a new invoice for the job instead.");
        }
        invoice.cancelled = false;
        queueForQuickBooks(db, invoice);
        for (const { id, customerAddress } of item.record.units) {
          const unit = db.equipment.find((e) => e.id === id)!;
          unit.soldOnInvoice = invoice.id;
          unit.customerAddress = customerAddress;
        }
        return `Invoice ${invoice.id} is active again`;
      }
    }
  });
