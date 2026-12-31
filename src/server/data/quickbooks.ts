import "server-only";
import { UserError } from "@/server/errors";
import { read, transaction, type Db } from "@/server/store";
import type { Invoice, InvoiceQuickBooks, QuickBooksConnection } from "@/types";

/** An invoice being sent for longer than this was interrupted and may be tried again. */
const STUCK_MS = 2 * 60_000;

export const getQuickBooks = async () => (await read()).quickbooks;
export const setQuickBooks = (change: QuickBooksConnection | null | Partial<QuickBooksConnection>) =>
  transaction((db) => {
    db.quickbooks = change === null ? null : db.quickbooks ? { ...db.quickbooks, ...change } : (change as QuickBooksConnection);
  });
/** A new or different company: ids from the old one mean nothing there, so every invoice starts afresh. */
export const connectQuickBooks = (connection: QuickBooksConnection) =>
  transaction((db) => {
    const same = db.quickbooks && !db.quickbooks.demo && db.quickbooks.realmId === connection.realmId;
    if (same) connection = { ...connection, customers: db.quickbooks!.customers, item: db.quickbooks!.item ?? connection.item, taxCode: db.quickbooks!.taxCode ?? connection.taxCode, zeroTaxCode: db.quickbooks!.zeroTaxCode ?? connection.zeroTaxCode, autoSend: db.quickbooks!.autoSend };
    else for (const i of db.invoices) i.quickbooks = null;
    db.quickbooks = connection;
  });

const blank = (): InvoiceQuickBooks => ({ state: "waiting", id: null, round: 1, payments: {}, at: new Date().toISOString(), error: null, note: null });

/**
 * Marks an invoice as having something to send (inside the same transaction as the change itself). Only invoices already
 * known to QuickBooks are queued, unless `isNew`. The sending happens afterwards, so QuickBooks can never block an invoice.
 */
export function queueForQuickBooks(db: Db, invoice: Invoice, isNew = false) {
  if (!db.quickbooks?.autoSend) return;
  if (invoice.quickbooks) Object.assign(invoice.quickbooks, { state: "waiting", error: null, at: new Date().toISOString() });
  else if (isNew) invoice.quickbooks = blank();
}
/** Queues chosen invoices, or everything that isn't in QuickBooks yet. Returns how many. */
export const queueInvoices = (id?: string) =>
  transaction((db) => {
    if (!db.quickbooks) throw new UserError("QuickBooks isn't connected.", "Connect it on the Connections page first.");
    const list = db.invoices.filter((i) => (id ? i.id === id : (!i.quickbooks && !i.cancelled) || i.quickbooks?.state === "failed"));
    for (const i of list) i.quickbooks = i.quickbooks ? { ...i.quickbooks, state: "waiting", error: null, at: new Date().toISOString() } : blank();
    return list.length;
  });

const claimable = (i: Invoice) =>
  i.quickbooks?.state === "waiting" || (i.quickbooks?.state === "sending" && Date.now() - Date.parse(i.quickbooks.at) > STUCK_MS);
export const waitingForQuickBooks = async () => {
  const db = await read();
  return db.quickbooks && !db.quickbooks.broken ? db.invoices.filter(claimable).length : 0;
};
/** Takes the oldest waiting invoice so no other tab or server sends it at the same time. */
export const claimInvoice = () =>
  transaction((db) => {
    if (!db.quickbooks || db.quickbooks.broken) return null;
    const invoice = db.invoices.find(claimable);
    if (!invoice) return null;
    Object.assign(invoice.quickbooks!, { state: "sending", at: new Date().toISOString() });
    return {
      invoice: structuredClone(invoice), connection: db.quickbooks,
      customer: db.customers.find((c) => c.id === invoice.customerId) ?? null, job: db.jobs.find((j) => j.id === invoice.jobId) ?? null,
    };
  });
export type Claim = NonNullable<Awaited<ReturnType<typeof claimInvoice>>>;

/** Saves progress while sending. If the invoice changed meanwhile (state is "waiting" again) that stays, so the change is sent next. */
export const saveProgress = (id: string, change: Partial<InvoiceQuickBooks>) =>
  transaction((db) => {
    const qb = db.invoices.find((i) => i.id === id)?.quickbooks;
    if (!qb) return;
    const { state, ...rest } = change;
    Object.assign(qb, rest, { at: new Date().toISOString() });
    if (state && qb.state === "sending") qb.state = state;
  });
export const rememberCustomer = (customerId: string, quickBooksId: string) =>
  transaction((db) => {
    if (db.quickbooks) db.quickbooks.customers[customerId] = quickBooksId;
  });

export async function quickBooksSummary() {
  const db = await read();
  const count = (state: string) => db.invoices.filter((i) => i.quickbooks?.state === state).length;
  return { sent: count("sent"), waiting: count("waiting") + count("sending"), failed: count("failed"), never: db.invoices.filter((i) => !i.quickbooks && !i.cancelled).length };
}
