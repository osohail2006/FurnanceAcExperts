"use server";
import { formatDate, today } from "@/lib/dates";
import { run } from "@/server/action";
import { createLead, deleteLead, leadToCustomer, moveLead, updateLead } from "@/server/data/leads";
import { UserError } from "@/server/errors";
import { date, oneOf, optionalDate, text } from "@/server/form";
import { LOST_REASONS, SERVICE_TYPES, type FormState } from "@/types";

const opt = (fd: FormData, name: string, label: string, max = 200) => text(fd, name, label, { required: false, max });

export async function saveLead(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  return run("records", id ? "Couldn't save the call" : "Couldn't add the call", async (user) => {
    const input = {
      date: date(fd, "date", "Date"),
      name: opt(fd, "name", "Name"),
      phone: opt(fd, "phone", "Phone", 40),
      email: opt(fd, "email", "Email"),
      address: opt(fd, "address", "Address", 300),
      type: oneOf(fd, "type", "Service type", SERVICE_TYPES),
      need: opt(fd, "need", "What they need", 500),
      source: opt(fd, "source", "Lead source", 100),
    };
    if (!input.name && !input.phone) throw new UserError("A call needs a name or a phone number.", "Fill in at least one of them and save again.");
    if (input.date > today()) throw new UserError("The call can't be in the future.", "Pick today or an earlier date.");
    const who = input.name || input.phone;
    if (id) {
      await updateLead(id, input);
      return { toast: "Call saved", detail: who, to: `/leads/${id}`, log: { kind: "customer", text: `updated the call from ${who}`, href: `/leads/${id}` } };
    }
    const lead = await createLead(input, opt(fd, "note", "Notes", 2000), user.name, optionalDate(fd, "followUpOn", "Call back on"));
    return { toast: "Call added", detail: who, to: `/leads/${lead.id}`, log: { kind: "customer", text: `logged a call from ${who}`, href: `/leads/${lead.id}` } };
  });
}

export async function updateLeadStatus(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", "Couldn't update the call", async (user) => {
    const id = text(fd, "id", "Call");
    const to = oneOf(fd, "to", "Status", ["New", "Follow up", "Not landed"] as const);
    const followUpOn = to === "New" ? null : to === "Follow up" ? date(fd, "followUpOn", "Call back on") : optionalDate(fd, "followUpOn", "Try again on");
    const lead = await moveLead(id, { to, followUpOn, lostReason: to === "Not landed" ? oneOf(fd, "lostReason", "Reason", LOST_REASONS) : null, note: opt(fd, "note", "Note", 2000) }, user.name);
    const who = lead.name || lead.phone;
    const toast = to === "Not landed" ? "Marked as not landed" : to === "Follow up" ? "Follow-up set" : "Call is open again";
    return {
      toast, detail: `${who}${to === "Not landed" ? ` · ${lead.lostReason}` : followUpOn ? ` · ${formatDate(followUpOn)}` : ""}`,
      log: { kind: "customer", text: to === "Not landed" ? `marked ${who} as not landed (${lead.lostReason})` : to === "Follow up" ? `will call ${who} back on ${formatDate(followUpOn!)}` : `opened the call from ${who} again`, href: `/leads/${id}` },
    };
  });
}

/** "Create job" / "Book a visit": adds the caller as a customer if needed and opens the form filled in. The job itself lands the call. */
export async function bookLead(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", "Couldn't go on with this call", async () => {
    const id = text(fd, "id", "Call");
    const what = oneOf(fd, "what", "Step", ["job", "visit"] as const);
    const { customer, added } = await leadToCustomer(id);
    return {
      toast: added ? "Customer added" : "Customer found", detail: `${customer.name} · fill in the ${what === "job" ? "job" : "visit"} to finish`,
      to: `/${what === "job" ? "jobs" : "appointments"}/new?lead=${id}`,
      log: added ? { kind: "customer", text: `added customer ${customer.name} from a call`, href: `/customers?id=${customer.id}` } : undefined,
    };
  });
}

export async function removeLead(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", "Couldn't delete the call", async () => {
    const { name, undo } = await deleteLead(text(fd, "id", "Call"));
    return { toast: "Call deleted", detail: name, undo, to: "/leads", log: { kind: "customer", text: `deleted the call from ${name}` } };
  });
}
