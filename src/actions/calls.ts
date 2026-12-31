"use server";
import { callerName, showPhone } from "@/lib/callers";
import { plural } from "@/lib/format";
import { run } from "@/server/action";
import { callToLead, dismissCall, stopIgnoring } from "@/server/data/calls";
import { leadToCustomer } from "@/server/data/leads";
import { UserError } from "@/server/errors";
import { oneOf, text } from "@/server/form";
import { ServiceError } from "@/server/integrations";
import { demoAnswer, demoRing, phoneMode, syncCalls } from "@/server/ringcentral";
import { SERVICE_TYPES, type FormState } from "@/types";

/** "Make it a lead" on a phone call. The button pressed says what comes next: just save, create the job, or book a visit. */
export async function reviewCall(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", "Couldn't save the call", async () => {
    const next = oneOf(fd, "next", "Step", ["save", "job", "visit"] as const);
    const opt = (name: string, label: string, max: number) => text(fd, name, label, { required: false, max });
    const input = { name: opt("name", "Name", 200), type: oneOf(fd, "type", "Service type", SERVICE_TYPES), need: opt("need", "What they need", 500), source: opt("source", "Lead source", 100) };
    if (next !== "save" && !input.name) throw new UserError("A job or a visit needs the caller's name.", "Type the name, or choose Save for later.");
    const lead = await callToLead(text(fd, "id", "Call"), input);
    const who = lead.name || lead.phone;
    const log = { kind: "customer" as const, text: `logged a call from ${who}`, href: `/leads/${lead.id}` };
    if (next === "save") return { toast: "Saved as a lead", detail: who, link: { label: "Open it →", href: `/leads/${lead.id}` }, log };
    const { added } = await leadToCustomer(lead.id);
    return { toast: added ? "Customer added" : "Customer found", detail: `${who} · fill in the ${next} to finish`, to: `/${next === "job" ? "jobs" : "appointments"}/new?lead=${lead.id}`, log };
  });
}
export async function dismissPhoneCall(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", "Couldn't sort the call", async (user) => {
    const ignore = fd.get("ignore") === "yes";
    const { who, calls, undo } = await dismissCall(text(fd, "id", "Call"), user.name, ignore);
    const name = callerName(who) || showPhone(who);
    return ignore
      ? { toast: "Number ignored", detail: `Calls from ${name} no longer need sorting`, undo }
      : { toast: "Not a lead", detail: `${name}${calls > 1 ? ` · ${plural(calls, "call")}` : ""}`, undo };
  });
}
export async function unignore(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", "Couldn't change the list", async () => {
    const number = text(fd, "number", "Number");
    await stopIgnoring(number);
    return { toast: "No longer ignored", detail: showPhone(number) };
  });
}
export async function refreshCalls(): Promise<FormState> {
  return run("records", "Couldn't read the calls", async () => {
    if (phoneMode() !== "real") return { toast: "Demo calls", detail: "Connect RingCentral to see your real calls here" };
    const added = await syncCalls().catch((e) => {
      throw new UserError(e instanceof ServiceError ? e.message : "The calls couldn't be read.", "Try again in a minute. If it keeps happening, an administrator can check the Connections page.");
    });
    return { toast: added ? `${plural(added, "new call")} to sort` : "No new calls" };
  });
}
export async function simulateCall(): Promise<FormState> {
  return run("records", "Couldn't start the demo call", async () => {
    if (phoneMode() !== "demo") throw new UserError("Demo calls only work on demo data.", "Call your business number from a mobile phone instead.");
    await demoRing();
    return { toast: "Demo call started", detail: "The pop-up shows up in a moment" };
  });
}
/** The demo pop-up's buttons. In real life the phone itself is answered. */
export async function stepDemoCall(sessionId: string, step: "answer" | "miss" | "end") {
  return run("records", "Couldn't do that", async (user) => {
    if (phoneMode() !== "demo" || !["answer", "miss", "end"].includes(step)) throw new UserError("Demo calls only work on demo data.");
    await demoAnswer(String(sessionId), step, user.name);
    return { toast: step === "answer" ? "Call answered" : step === "miss" ? "Missed call" : "Call ended", detail: step === "miss" ? "It is waiting in Calls & leads" : undefined };
  });
}
