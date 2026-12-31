import "server-only";
import { today } from "@/lib/dates";
import { samePhone } from "@/lib/whatsapp";
import { attachCalls } from "@/server/data/calls";
import { toTrash } from "@/server/data/trash";
import { UserError } from "@/server/errors";
import { nextId, read, transaction, type Db } from "@/server/store";
import { LOST_REASONS, type Lead, type LostReason } from "@/types";

export const listLeads = async () => (await read()).leads;
export const getLead = async (id: string) => (await read()).leads.find((l) => l.id === id) ?? null;

export type LeadInput = Pick<Lead, "date" | "name" | "phone" | "email" | "address" | "type" | "need" | "source">;

function find(db: Db, id: string) {
  const lead = db.leads.find((l) => l.id === id);
  if (!lead) throw new UserError("This call no longer exists.", "Refresh the page to see the current list.");
  return lead;
}
/** The customer this caller already is: the one linked before, or one with the same phone number. */
const customerOf = (db: Db, lead: Pick<Lead, "customerId" | "phone">) =>
  db.customers.find((c) => c.id === lead.customerId) ?? db.customers.find((c) => samePhone(c.phone, lead.phone));

/** A landed call stays landed while its job stands. */
function assertOpenable(db: Db, lead: Lead) {
  const job = lead.jobId && db.jobs.find((j) => j.id === lead.jobId);
  if (job && job.status !== "Cancelled") throw new UserError(`This call was landed as job ${job.id}.`, `Cancel job ${job.id} first if it isn't going ahead.`);
}

export const createLead = (input: LeadInput, note: string, by: string, followUpOn: string | null) =>
  transaction((db) => {
    const lead: Lead = {
      ...input, id: nextId(db, "L"), status: followUpOn ? "Follow up" : "New", followUpOn, lostReason: null, closedOn: null,
      notes: note ? [{ date: today(), by, text: note }] : [], customerId: null, jobId: null,
    };
    lead.customerId = customerOf(db, lead)?.id ?? null;
    db.leads.push(lead);
    attachCalls(db, lead);
    return lead;
  });
export const updateLead = (id: string, input: LeadInput) =>
  transaction((db) => Object.assign(find(db, id), input));

/** Adds a note and moves the lead: call back later, not landed, or open again. */
export const moveLead = (id: string, change: { to: "Follow up" | "Not landed" | "New"; followUpOn: string | null; lostReason: LostReason | null; note: string }, by: string) =>
  transaction((db) => {
    const lead = find(db, id);
    assertOpenable(db, lead);
    if (change.to === "Not landed" && !(change.lostReason && LOST_REASONS.includes(change.lostReason))) throw new UserError("Choose why this call wasn't landed.");
    lead.status = change.to;
    lead.followUpOn = change.followUpOn;
    lead.lostReason = change.to === "Not landed" ? change.lostReason : null;
    lead.closedOn = change.to === "Not landed" ? today() : null;
    lead.jobId = null;
    if (change.note) lead.notes.unshift({ date: today(), by, text: change.note });
    return lead;
  });

/** Makes sure the caller is on file as a customer (new ones are added from the call), ready to book. */
export const leadToCustomer = (id: string) =>
  transaction((db) => {
    const lead = find(db, id);
    assertOpenable(db, lead);
    let customer = customerOf(db, lead);
    const added = !customer;
    if (!customer) {
      if (!lead.name) throw new UserError("This call has no name yet.", "Edit the call and add the caller's name first.");
      customer = {
        id: nextId(db, "C", 3), name: lead.name, saleDate: today(), installationDate: null, description: lead.need || lead.type,
        leadSource: lead.source, phone: lead.phone, address: lead.address, email: lead.email,
      };
      db.customers.push(customer);
    }
    lead.customerId = customer.id;
    return { customer, added };
  });

/** Called when a job is created (inside the same transaction): the job lands the call. */
export function landLead(db: Db, leadId: string, job: { id: string; customerId: string }) {
  const lead = find(db, leadId);
  assertOpenable(db, lead);
  Object.assign(lead, { status: "Landed", jobId: job.id, customerId: job.customerId, closedOn: today(), followUpOn: null, lostReason: null });
}

export const deleteLead = (id: string) =>
  transaction((db) => {
    const lead = find(db, id);
    assertOpenable(db, lead);
    db.leads = db.leads.filter((l) => l !== lead);
    // Its phone calls stay in the log, no longer as a lead.
    for (const c of db.phone.calls) if (c.leadId === id) Object.assign(c, { state: "dismissed", leadId: null });
    return { name: lead.name || lead.phone, undo: toTrash(db, { kind: "lead", record: lead }) };
  });
