import "server-only";
import { invoiceTotals, round2 } from "@/lib/billing";
import { today } from "@/lib/dates";
import { samePhone } from "@/lib/whatsapp";
import { toTrash } from "@/server/data/trash";
import { UserError } from "@/server/errors";
import { nextId, read, transaction, type Db } from "@/server/store";
import type { IgnoredNumber, Lead, LiveCall, PhoneCall, PhoneData } from "@/types";

/** Calls kept in the log. Older ones drop off; the calls & leads list itself keeps everything. */
const KEEP = 3000;
/** A live call nobody told us the end of disappears after this long. */
const LIVE_MS = 60 * 60_000;
const RINGING_MS = 3 * 60_000;

export const getPhone = async (): Promise<PhoneData> => (await read()).phone;
export const listCalls = async () => (await read()).phone.calls;
/** Calls of the numbers on one lead, newest first. */
export const callsOf = async (leadId: string) => (await read()).phone.calls.filter((c) => c.leadId === leadId);
/** How many callers wait to be sorted: someone who rang three times counts once, as on the calls page. */
export const callsToReview = async () => {
  const waiting = (await read()).phone.calls.filter((c) => c.state === "review");
  return waiting.filter((c, i) => !c.number || waiting.findIndex((x) => samePhone(x.number, c.number)) === i).length;
};

export type NewCall = Omit<PhoneCall, "id" | "state" | "leadId">;

const same = (a: string, b: string) => a === b || samePhone(a, b);
const openLead = (db: Db, number: string) =>
  number ? db.leads.filter((l) => (l.status === "New" || l.status === "Follow up") && samePhone(l.phone, number)).at(-1) : undefined;

/** Saves what the phone system sent and when it was read, as one step. Returns how many calls are new to review. */
export const saveSync = (calls: NewCall[], at: string) =>
  transaction((db) => {
    Object.assign(db.phone, { lastSyncAt: at, lastError: null });
    return putCalls(db, calls);
  });
/** Puts calls in the log. A call already there is updated, never added twice. Returns the new ones to review. */
function putCalls(db: Db, calls: NewCall[]) {
  const known = new Map(db.phone.calls.map((c) => [c.sessionId, c]));
  let review = 0;
  for (const call of calls) {
    const old = known.get(call.sessionId);
    if (old) {
      Object.assign(old, call);
      continue;
    }
    const lead = openLead(db, call.number);
    const ignored = call.number !== "" && db.phone.ignored.some((n) => same(n.number, call.number));
    const record: PhoneCall = { ...call, id: nextId(db, "PC"), state: ignored ? "ignored" : lead ? "lead" : "review", leadId: ignored ? null : lead?.id ?? null };
    if (record.state === "review") review++;
    known.set(record.sessionId, record);
    db.phone.calls.push(record);
  }
  db.phone.calls.sort((a, b) => b.at.localeCompare(a.at));
  if (db.phone.calls.length > KEEP) db.phone.calls.length = KEEP;
  return review;
}

/** Ties a caller's unsorted calls to their lead (inside the same transaction). */
export function attachCalls(db: Db, lead: Lead, dismissedToo = false) {
  if (!lead.phone) return;
  for (const c of db.phone.calls)
    if ((c.state === "review" || (dismissedToo && c.state === "dismissed")) && c.number && samePhone(c.number, lead.phone)) Object.assign(c, { state: "lead", leadId: lead.id });
}

/** The call and every other unsorted call from the same number: they are reviewed together. */
function group(db: Db, id: string) {
  const call = db.phone.calls.find((c) => c.id === id);
  if (!call || call.state !== "review") throw new UserError("This call has already been sorted.", "Refresh the page to see what is left.");
  const calls = db.phone.calls.filter((c) => c.state === "review" && (c === call || (call.number && samePhone(c.number, call.number))));
  return { call, calls };
}
const keep = (calls: PhoneCall[]) => calls.map(({ id, state, leadId }) => ({ id, state, leadId }));

/** "Make it a lead": one lead from all the unsorted calls of this number, on the day of the first one. */
export const callToLead = (id: string, input: Pick<Lead, "name" | "type" | "need" | "source">) =>
  transaction((db) => {
    const { call, calls } = group(db, id);
    const customer = db.customers.find((c) => samePhone(c.phone, call.number));
    if (!input.name && !call.number) throw new UserError("This caller hid their number, so a name is needed.", "Type the caller's name and save again.");
    const lead: Lead = {
      ...input, id: nextId(db, "L"), date: calls.at(-1)!.at.slice(0, 10), phone: call.number, email: customer?.email ?? "", address: customer?.address ?? "",
      status: "New", followUpOn: null, lostReason: null, closedOn: null, notes: [], customerId: customer?.id ?? null, jobId: null,
    };
    db.leads.push(lead);
    for (const c of calls) Object.assign(c, { state: "lead", leadId: lead.id });
    return lead;
  });

/** Not a lead: a wrong number, a question, a supplier. With `ignore`, later calls from this number skip the review too. */
export const dismissCall = (id: string, by: string, ignore: boolean) =>
  transaction((db) => {
    const { call, calls } = group(db, id);
    if (ignore && !call.number) throw new UserError("This caller hid their number, so it can't be ignored.", "Choose Not a lead instead.");
    const undo = toTrash(db, { kind: "calls", record: keep(calls), ...(ignore && { unignore: call.number }) });
    for (const c of calls) c.state = ignore ? "ignored" : "dismissed";
    if (ignore) db.phone.ignored.unshift({ number: call.number, name: call.callerId, by, date: today() } satisfies IgnoredNumber);
    return { who: call.callerId || call.number || "Private number", calls: calls.length, undo };
  });

export const stopIgnoring = (number: string) =>
  transaction((db) => {
    db.phone.ignored = db.phone.ignored.filter((n) => n.number !== number);
  });

/* ---------- Live calls ---------- */

const fresh = (c: LiveCall) => Date.now() - Date.parse(c.since) < (c.status === "ringing" ? RINGING_MS : LIVE_MS);

/** One live event: who is calling and what each phone it rings on is doing. The call ends when all of them are done. */
export const liveEvent = (e: { sessionId: string; number: string; callerId: string; party: string; state: "ringing" | "answered" | "ended" }) =>
  transaction((db) => {
    const live = db.phone.live.filter(fresh);
    let call = live.find((c) => c.sessionId === e.sessionId);
    if (!call) {
      if (e.state === "ended") { db.phone.live = live; return; }
      call = { sessionId: e.sessionId, number: e.number, callerId: e.callerId, since: new Date().toISOString(), status: "ringing", parties: {} };
      live.unshift(call);
    }
    call.number ||= e.number;
    call.callerId ||= e.callerId;
    call.parties[e.party] = e.state;
    const states = Object.values(call.parties);
    if (states.includes("answered")) call.status = "answered";
    db.phone.live = states.every((s) => s === "ended") ? live.filter((c) => c !== call) : live;
  });
/** Calls going on now, with what the person picking up needs to know about the caller. */
export async function liveCalls(withMoney: boolean) {
  const db = await read();
  return db.phone.live.filter(fresh).map((c) => ({ ...describeCaller(db, c.number, withMoney), sessionId: c.sessionId, number: c.number, callerId: c.callerId, since: c.since, status: c.status }));
}
/** Who this number is: customer, last service, open lead. `owes` only for people who may see money. */
function describeCaller(db: Db, number: string, withMoney: boolean) {
  const customer = db.customers.find((c) => samePhone(c.phone, number));
  const lead = openLead(db, number);
  const last = customer && db.jobs.filter((j) => j.customerId === customer.id && j.status === "Completed").sort((a, b) => b.date.localeCompare(a.date))[0];
  const visit = customer && db.appointments.filter((a) => a.customerId === customer.id && a.start.slice(0, 10) >= today() && a.status !== "Cancelled" && a.status !== "Completed").sort((a, b) => a.start.localeCompare(b.start))[0];
  return {
    customer: customer ? { id: customer.id, name: customer.name, address: customer.address } : null,
    lead: lead ? { id: lead.id, need: lead.need || lead.type } : null,
    last: last ? { service: last.service, date: last.date } : null,
    visit: visit ? { service: visit.service, start: visit.start } : null,
    owes: withMoney && customer ? owed(db, customer.id) : null,
  };
}
export type LiveCaller = Awaited<ReturnType<typeof liveCalls>>[number];
function owed(db: Db, customerId: string) {
  let sum = 0;
  for (const i of db.invoices) if (i.customerId === customerId) sum += invoiceTotals(i).balance;
  return round2(sum);
}

/* ---------- State of the connection ---------- */

export const setPhone = (change: Partial<Pick<PhoneData, "lastSyncAt" | "lastError" | "webhook" | "live">>) =>
  transaction((db) => {
    Object.assign(db.phone, change);
  });

/** Demo only: what the person does with a pretend call. It lands in the log like a real one. */
export const demoStep = (sessionId: string, step: "answer" | "miss" | "end", by: string, local: (iso: string) => string) =>
  transaction((db) => {
    const live = db.phone.live.find((c) => c.sessionId === sessionId);
    if (!live) return;
    if (step === "answer") live.status = "answered";
    else db.phone.live = db.phone.live.filter((c) => c !== live);
    if (step !== "end" || live.status !== "answered")
      putCalls(db, [{ sessionId, at: local(live.since), number: live.number, callerId: live.callerId, result: step === "miss" ? "Missed" : "Answered", seconds: step === "miss" ? 0 : 74, answeredBy: step === "miss" ? "" : by }]);
  });
