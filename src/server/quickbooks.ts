import "server-only";
import { invoiceTotals, round2 } from "@/lib/billing";
import { money } from "@/lib/format";
import { claimInvoice, connectQuickBooks, getQuickBooks, rememberCustomer, saveProgress, setQuickBooks, type Claim } from "@/server/data/quickbooks";
import { decrypt, demoAllowed, encrypt, request, secretReady, ServiceError } from "@/server/integrations";
import type { Customer, QuickBooksConnection } from "@/types";

/**
 * QuickBooks Online: invoices made here are created there, with their customer, payments and cancellation.
 * One way only: this app never changes its own records because of QuickBooks.
 *
 * Needs an app at developer.intuit.com (scope: Accounting) whose redirect address is <app address>/api/quickbooks/callback.
 */
export const QB_KEYS = ["QUICKBOOKS_CLIENT_ID", "QUICKBOOKS_CLIENT_SECRET"] as const;
export const quickBooksReady = () => QB_KEYS.every((k) => process.env[k]) && secretReady();
export const quickBooksDemo = () => !quickBooksReady() && demoAllowed;

const SANDBOX = process.env.QUICKBOOKS_ENVIRONMENT !== "production";
export const quickBooksSandbox = SANDBOX;
const API = SANDBOX ? "https://sandbox-quickbooks.api.intuit.com" : "https://quickbooks.api.intuit.com";
const TOKEN_URL = "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer";
const REVOKE_URL = "https://developer.api.intuit.com/v2/oauth2/tokens/revoke";
const MINOR_VERSION = "75";

/* ---------- Signing in ---------- */

type Tokens = { access: string; refresh: string };
const basic = () => `Basic ${Buffer.from(`${process.env.QUICKBOOKS_CLIENT_ID}:${process.env.QUICKBOOKS_CLIENT_SECRET}`).toString("base64")}`;
const redirectUri = (base: string) => `${base}/api/quickbooks/callback`;

export const loginUrl = (base: string, state: string) =>
  `https://appcenter.intuit.com/connect/oauth2?${new URLSearchParams({ client_id: process.env.QUICKBOOKS_CLIENT_ID ?? "", response_type: "code", scope: "com.intuit.quickbooks.accounting", redirect_uri: redirectUri(base), state })}`;

async function tokens(form: Record<string, string>) {
  const res = await request("QuickBooks", TOKEN_URL, {
    method: "POST", headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded", Authorization: basic() }, body: new URLSearchParams(form),
  });
  const t = (await res.json()) as { access_token: string; refresh_token: string; expires_in: number };
  return { secret: encrypt({ access: t.access_token, refresh: t.refresh_token } satisfies Tokens), expiresAt: Date.now() + (t.expires_in - 120) * 1000, access: t.access_token };
}

/** Finishes the sign-in: swaps the code for tokens, then picks sensible defaults (item and tax codes) from the company. */
export async function finishLogin(base: string, code: string, realmId: string, by: string, today: string) {
  const t = await tokens({ grant_type: "authorization_code", code, redirect_uri: redirectUri(base) });
  const at = { realmId, access: t.access };
  const info = (await call<{ CompanyInfo: { CompanyName: string; Country?: string } }>(at, "GET", `companyinfo/${encodeURIComponent(realmId)}`)).CompanyInfo;
  const [items, codes] = await Promise.all([serviceItems(at), taxCodes(at)]);
  const connection: QuickBooksConnection = {
    demo: false, realmId, company: info.CompanyName, country: info.Country ?? "", secret: t.secret, expiresAt: t.expiresAt, connectedBy: by, connectedAt: today, autoSend: true,
    item: items.find((i) => /^services?$/i.test(i.name)) ?? items[0] ?? null,
    taxCode: null, zeroTaxCode: codes.find((c) => /exempt|zero|out of scope/i.test(c.name)) ?? null, customers: {}, broken: null,
  };
  await connectQuickBooks(connection);
  return connection.company;
}
export async function disconnect() {
  const c = await getQuickBooks();
  if (c && !c.demo && c.secret) {
    const body = JSON.stringify({ token: decrypt<Tokens>(c.secret).refresh });
    // If Intuit can't be reached the connection is still removed here.
    await request("QuickBooks", REVOKE_URL, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: basic() }, body }).catch((e) => console.error("[quickbooks] revoke", e.message));
  }
  await setQuickBooks(null);
}

/* ---------- Requests ---------- */

type Access = { realmId: string; access: string };
const g = globalThis as typeof globalThis & { __qbRefresh?: Promise<Access> };

async function access(c: QuickBooksConnection): Promise<Access> {
  if (c.expiresAt > Date.now()) return { realmId: c.realmId, access: decrypt<Tokens>(c.secret).access };
  g.__qbRefresh ??= (async () => {
    const now = (await getQuickBooks()) ?? c; // another request may have refreshed it already
    if (now.expiresAt > Date.now()) return { realmId: now.realmId, access: decrypt<Tokens>(now.secret).access };
    try {
      const t = await tokens({ grant_type: "refresh_token", refresh_token: decrypt<Tokens>(now.secret).refresh });
      await setQuickBooks({ secret: t.secret, expiresAt: t.expiresAt, broken: null });
      return { realmId: now.realmId, access: t.access };
    } catch (e) {
      if (e instanceof ServiceError && (e.status === 400 || e.status === 401)) {
        await setQuickBooks({ broken: "QuickBooks ended the connection." });
        throw new ServiceError("QuickBooks ended the connection. Connect it again on the Connections page.", e.status, e.body);
      }
      throw e;
    }
  })().finally(() => { g.__qbRefresh = undefined; });
  return g.__qbRefresh;
}

async function call<T>(at: Access, method: "GET" | "POST", path: string, body?: unknown, requestId?: string): Promise<T> {
  const url = new URL(`${API}/v3/company/${encodeURIComponent(at.realmId)}/${path}`);
  url.searchParams.set("minorversion", MINOR_VERSION);
  // The same request id twice gives the first answer again instead of a second invoice.
  if (requestId) url.searchParams.set("requestid", requestId.slice(0, 50));
  try {
    const res = await request("QuickBooks", url.toString(), {
      method, headers: { Accept: "application/json", Authorization: `Bearer ${at.access}`, ...(body !== undefined && { "Content-Type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body),
    }, 20_000);
    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof ServiceError && e.body) {
      const fault = readFault(e.body);
      if (fault) throw new ServiceError(`QuickBooks: ${fault.text}`, e.status, fault.code, e.retry);
    }
    throw e;
  }
}
function readFault(body: string) {
  try {
    const f = JSON.parse(body) as { Fault?: { Error?: { Message?: string; Detail?: string; code?: string }[] } };
    const err = f.Fault?.Error?.[0];
    return err ? { text: (err.Detail || err.Message || "unknown error").slice(0, 300), code: err.code ?? "" } : null;
  } catch {
    return null;
  }
}
const quote = (s: string) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
const query = <T>(at: Access, sql: string) => call<{ QueryResponse: T }>(at, "GET", `query?query=${encodeURIComponent(sql)}`).then((r) => r.QueryResponse);

type Named = { id: string; name: string };
const named = (rows: { Id: string; Name: string }[] = []): Named[] => rows.map((r) => ({ id: r.Id, name: r.Name }));
const serviceItems = async (at: Access) => named((await query<{ Item?: { Id: string; Name: string }[] }>(at, "select Id, Name from Item where Type = 'Service' and Active = true maxresults 200")).Item);
const taxCodes = async (at: Access) => named((await query<{ TaxCode?: { Id: string; Name: string }[] }>(at, "select Id, Name from TaxCode where Active = true maxresults 200")).TaxCode);

/** The items and tax codes to choose from on the Connections page. */
export async function quickBooksChoices(c: QuickBooksConnection): Promise<{ items: Named[]; taxCodes: Named[] }> {
  if (c.demo) return { items: [{ id: "1", name: "Services" }, { id: "2", name: "Installation" }], taxCodes: [{ id: "5", name: "HST ON" }, { id: "2", name: "Exempt" }, { id: "3", name: "Zero-rated" }] };
  const at = await access(c);
  const [items, codes] = await Promise.all([serviceItems(at), taxCodes(at)]);
  return { items, taxCodes: codes };
}

/* ---------- Sending ---------- */

/** QuickBooks wants customer names unique and without colons. */
const cleanName = (s: string) => s.replace(/[:\t\r\n]+/g, " ").trim().slice(0, 90);
async function customerIn(at: Access, c: QuickBooksConnection, customer: Customer) {
  if (c.customers[customer.id]) return c.customers[customer.id];
  const name = cleanName(customer.name) || customer.id;
  const taken = new Set(Object.values(c.customers));
  const found = (await query<{ Customer?: { Id: string }[] }>(at, `select Id from Customer where DisplayName = ${quote(name)}`)).Customer?.[0];
  let id = found && !taken.has(found.Id) ? found.Id : null;
  if (!id) {
    const create = (DisplayName: string) => call<{ Customer: { Id: string } }>(at, "POST", "customer", {
      DisplayName,
      ...(customer.phone && { PrimaryPhone: { FreeFormNumber: customer.phone.slice(0, 30) } }),
      ...(customer.email && { PrimaryEmailAddr: { Address: customer.email } }),
      ...(customer.address && { BillAddr: { Line1: customer.address.slice(0, 500) } }),
    });
    const second = `${name} (${customer.id})`;
    // 6240: the name is used already, by another customer, a supplier or an employee.
    const made = await create(found ? second : name).catch((e) => {
      if (e instanceof ServiceError && e.body === "6240" && !found) return create(second);
      throw e;
    });
    id = made.Customer.Id;
  }
  await rememberCustomer(customer.id, id);
  return id;
}

export function invoiceBody({ invoice, connection: c, job }: Pick<Claim, "invoice" | "connection" | "job">, customerId: string) {
  const t = invoiceTotals(invoice);
  const round = invoice.quickbooks?.round ?? 1;
  const us = c.country === "US";
  const code = invoice.taxRate > 0 ? c.taxCode : c.zeroTaxCode;
  if (!c.item) throw new ServiceError("Choose which QuickBooks item the invoice lines use, on the Connections page.", 400);
  if (!us && !code) throw new ServiceError(`Choose the QuickBooks tax code for invoices ${invoice.taxRate > 0 ? "with" : "without"} tax, on the Connections page.`, 400);
  return {
    DocNumber: `${invoice.id}${round > 1 ? `-${round}` : ""}`.slice(0, 21), TxnDate: invoice.issueDate, DueDate: invoice.dueDate, CustomerRef: { value: customerId },
    PrivateNote: `Job ${invoice.jobId}${job ? `: ${job.service}` : ""}`.slice(0, 1000),
    ...(!us && { GlobalTaxCalculation: "TaxExcluded" }),
    ...(us && invoice.taxRate > 0 && { TxnTaxDetail: { TotalTax: t.tax } }),
    Line: invoice.lines.map((l) => ({
      DetailType: "SalesItemLineDetail", Amount: round2(l.quantity * l.unitPrice), Description: l.description,
      SalesItemLineDetail: { ItemRef: { value: c.item!.id }, Qty: l.quantity, UnitPrice: l.unitPrice, TaxCodeRef: { value: us ? (invoice.taxRate > 0 ? "TAX" : "NON") : code!.id } },
    })),
  };
}

type Stored = { Id: string; SyncToken: string; TotalAmt?: number };
/** Brings QuickBooks in line with one invoice: creates it, adds or removes payments, or voids it. Each step is saved as it is done. */
async function push(claim: Claim) {
  const { invoice, connection: c, customer } = claim;
  const qb = invoice.quickbooks!;
  const at = await access(c);
  const dropPayments = async (keep: Set<string>) => {
    for (const [ours, theirs] of Object.entries(qb.payments)) {
      if (keep.has(ours)) continue;
      const p = await call<{ Payment: Stored }>(at, "GET", `payment/${theirs}`).catch(gone);
      if (p) await call(at, "POST", "payment?operation=delete", { Id: p.Payment.Id, SyncToken: p.Payment.SyncToken });
      delete qb.payments[ours];
      await saveProgress(invoice.id, { payments: qb.payments });
    }
  };

  if (invoice.cancelled) {
    if (qb.id) {
      await dropPayments(new Set());
      const i = await call<{ Invoice: Stored }>(at, "GET", `invoice/${qb.id}`).catch(gone);
      if (i) await call(at, "POST", "invoice?operation=void", { Id: i.Invoice.Id, SyncToken: i.Invoice.SyncToken });
    }
    return saveProgress(invoice.id, { state: "voided", id: null, round: qb.id ? qb.round + 1 : qb.round, error: null, note: null });
  }
  if (!customer) throw new ServiceError("The invoice's customer is no longer on file.", 400);
  const customerId = await customerIn(at, c, customer);
  const t = invoiceTotals(invoice);
  let note = qb.note;
  if (!qb.id) {
    const made = await call<{ Invoice: Stored }>(at, "POST", "invoice", invoiceBody(claim, customerId), `${invoice.id}-${qb.round}-${c.realmId}`);
    qb.id = made.Invoice.Id;
    const total = made.Invoice.TotalAmt;
    note = total !== undefined && Math.abs(total - t.total) > 0.01 ? `The total there is ${money(total)}, here it is ${money(t.total)}. Check the tax code on the Connections page.` : null;
    await saveProgress(invoice.id, { id: qb.id, note });
  }
  await dropPayments(new Set(invoice.payments.map((p) => p.id)));
  for (const p of invoice.payments) {
    if (qb.payments[p.id]) continue;
    const made = await call<{ Payment: Stored }>(at, "POST", "payment", {
      CustomerRef: { value: customerId }, TotalAmt: p.amount, TxnDate: p.date, PrivateNote: `Paid by ${p.method.toLowerCase()} · ${invoice.id}`,
      Line: [{ Amount: p.amount, LinkedTxn: [{ TxnId: qb.id, TxnType: "Invoice" }] }],
    }, `${p.id}-${qb.id}-${c.realmId}`);
    qb.payments[p.id] = made.Payment.Id;
    await saveProgress(invoice.id, { payments: qb.payments });
  }
  await saveProgress(invoice.id, { state: "sent", error: null, note });
}
/** Already removed in QuickBooks by hand (error 610) is as good as done. */
function gone(e: unknown): null {
  if (e instanceof ServiceError && (e.body === "610" || e.status === 404)) return null;
  throw e;
}

async function pretend({ invoice }: Claim) {
  await new Promise((r) => setTimeout(r, 1200));
  const qb = invoice.quickbooks!;
  if (invoice.cancelled) return saveProgress(invoice.id, { state: "voided", id: null, round: qb.round + 1, payments: {}, error: null });
  await saveProgress(invoice.id, {
    state: "sent", id: qb.id ?? String(1300 + (Number(invoice.id.replace(/\D/g, "")) % 1000)), error: null, note: null,
    payments: Object.fromEntries(invoice.payments.map((p) => [p.id, qb.payments[p.id] ?? `D${p.id}`])),
  });
}

/** Sends the next waiting invoice. Returns its id and whether it worked, or null when nothing is waiting. */
export async function sendNext(): Promise<{ id: string; ok: boolean } | null> {
  const claim = await claimInvoice();
  if (!claim) return null;
  const { id } = claim.invoice;
  try {
    await (claim.connection.demo ? pretend(claim) : push(claim));
    return { id, ok: true };
  } catch (e) {
    console.error("[quickbooks]", id, e instanceof ServiceError ? `${e.message} ${e.body.slice(0, 300)}` : e);
    await saveProgress(id, { state: "failed", error: e instanceof ServiceError ? e.message : "Something went wrong while sending it." });
    return { id, ok: false };
  }
}
