"use server";
import { invoiceTotals } from "@/lib/billing";
import { today } from "@/lib/dates";
import { money, plural } from "@/lib/format";
import { run } from "@/server/action";
import { addPayment, cancelInvoice, createInvoice, removePayment } from "@/server/data/invoices";
import { UserError } from "@/server/errors";
import { checkNumber, date, list, number, oneOf, text } from "@/server/form";
import { PAYMENT_METHODS, type FormState } from "@/types";

export async function generateInvoice(_: FormState, fd: FormData): Promise<FormState> {
  return run("finance", "Couldn't create the invoice", async () => {
    const lines = list(fd, "lines").map((l) => {
      const equipmentId = l.equipmentId ? String(l.equipmentId) : null;
      const description = String(l.description ?? "").trim().slice(0, 200);
      if (!equipmentId && !description) throw new UserError("One of the lines has no description.", "Describe every line, or remove the empty one.");
      return {
        equipmentId, description,
        // A unit from the inventory is one physical item.
        quantity: equipmentId ? 1 : checkNumber(l.quantity, "Quantity", { min: 1, max: 9999, integer: true }),
        unitPrice: checkNumber(l.unitPrice, "Unit price"),
      };
    });
    const invoice = await createInvoice({
      jobId: text(fd, "jobId", "Job"),
      issueDate: date(fd, "issueDate", "Issue date"),
      dueDate: date(fd, "dueDate", "Due date"),
      taxRate: number(fd, "taxRate", "Tax rate", { max: 100 }),
      lines,
    });
    const units = invoice.lines.filter((l) => l.equipmentId).length;
    return {
      toast: `Invoice ${invoice.id} created`,
      detail: `Total ${money(invoiceTotals(invoice).total)}${units ? ` · ${plural(units, "unit")} marked as sold` : ""}`,
      to: `/invoices/${invoice.id}`,
      log: { kind: "money", text: `created invoice ${invoice.id} (${money(invoiceTotals(invoice).total)})`, href: `/invoices/${invoice.id}` },
    };
  });
}
export async function recordPayment(_: FormState, fd: FormData): Promise<FormState> {
  return run("finance", "Couldn't record the payment", async () => {
    const id = text(fd, "id", "Invoice");
    const paidOn = date(fd, "date", "Payment date");
    if (paidOn > today()) throw new UserError("The payment date can't be in the future.", "Pick today or an earlier date.");
    const amount = number(fd, "amount", "Amount", { min: 0.01 });
    const method = oneOf(fd, "method", "Payment method", PAYMENT_METHODS);
    const { paymentId, balance } = await addPayment(id, { date: paidOn, amount, method });
    const log = { kind: "money" as const, text: `recorded a payment of ${money(amount)} on ${id}`, href: `/invoices/${id}` };
    return balance <= 0
      ? { toast: `Invoice ${id} paid in full`, detail: `${money(amount)} by ${method.toLowerCase()} · nothing left to pay`, undo: `pay:${id}:${paymentId}`, log }
      : { toast: "Payment recorded", detail: `${money(amount)} by ${method.toLowerCase()} · ${money(balance)} still owed`, undo: `pay:${id}:${paymentId}`, log };
  });
}
export async function undoPayment(_: FormState, fd: FormData): Promise<FormState> {
  return run("finance", "Couldn't remove the payment", async () => {
    const id = text(fd, "id", "Invoice");
    const { payment, undo } = await removePayment(id, text(fd, "paymentId", "Payment"));
    return { toast: "Payment removed", detail: `${money(payment.amount)} from invoice ${id}`, undo, log: { kind: "money", text: `removed a ${money(payment.amount)} payment from ${id}`, href: `/invoices/${id}` } };
  });
}
export async function voidInvoice(_: FormState, fd: FormData): Promise<FormState> {
  return run("finance", "Couldn't cancel the invoice", async () => {
    const id = text(fd, "id", "Invoice");
    const { units, undo } = await cancelInvoice(id);
    return { toast: `Invoice ${id} cancelled`, detail: units ? `${plural(units, "unit")} back in stock` : "It no longer counts as revenue", undo, log: { kind: "money", text: `cancelled invoice ${id}`, href: `/invoices/${id}` } };
  });
}
