"use server";
import { today } from "@/lib/dates";
import { plural } from "@/lib/format";
import { run } from "@/server/action";
import { connectQuickBooks, getQuickBooks, queueInvoices, setQuickBooks } from "@/server/data/quickbooks";
import { UserError } from "@/server/errors";
import { text } from "@/server/form";
import { appUrl, ServiceError } from "@/server/integrations";
import { disconnect, quickBooksChoices, quickBooksDemo } from "@/server/quickbooks";
import { ringCentralReady, startLive, stopLive, syncCalls } from "@/server/ringcentral";
import type { FormState } from "@/types";

const said = (e: unknown, fix: string): never => {
  if (e instanceof ServiceError) throw new UserError(e.message, fix);
  throw e;
};

export async function testRingCentral(): Promise<FormState> {
  return run("manage", "RingCentral isn't working yet", async () => {
    if (!ringCentralReady()) throw new UserError("The RingCentral keys are not set.", "Follow the steps on this page first.");
    const added = await syncCalls().catch((e) => said(e, "Check the steps on this page, then test again."));
    return { toast: "RingCentral works", detail: added ? `${plural(added, "new call")} to sort` : "No new calls right now" };
  });
}
export async function switchLive(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", "Couldn't change the live pop-up", async () => {
    if (!ringCentralReady()) throw new UserError("The RingCentral keys are not set.", "Follow the steps on this page first.");
    if (fd.get("on") !== "yes") {
      await stopLive().catch((e) => said(e, "Try again in a minute."));
      return { toast: "Live pop-up turned off" };
    }
    const base = appUrl();
    if (!base.startsWith("https://")) throw new UserError("The live pop-up needs the app on a public https address.", "It works once the app is hosted. Until then calls are read every few minutes.");
    await startLive(base).catch((e) => said(e, "Check that the RingCentral app has Call Control and Webhook Subscriptions, then try again."));
    return { toast: "Live pop-up is on", detail: "The next call shows up while the phone rings" };
  });
}

export async function disconnectQuickBooks(): Promise<FormState> {
  return run("manage", "Couldn't disconnect QuickBooks", async () => {
    await disconnect();
    return { toast: "QuickBooks disconnected", detail: "Invoices already there stay there" };
  });
}
export async function connectDemoQuickBooks(): Promise<FormState> {
  return run("manage", "Couldn't connect", async (user) => {
    if (!quickBooksDemo()) throw new UserError("The demo connection only works on demo data.");
    await connectQuickBooks({
      demo: true, realmId: "demo", company: "Furnace & AC Experts (demo)", country: "CA", secret: "", expiresAt: 0, connectedBy: user.name, connectedAt: today(), autoSend: true,
      item: { id: "1", name: "Services" }, taxCode: { id: "5", name: "HST ON" }, zeroTaxCode: { id: "2", name: "Exempt" }, customers: {}, broken: null,
    });
    return { toast: "Demo QuickBooks connected" };
  });
}
export async function saveQuickBooksSettings(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", "Couldn't save the QuickBooks settings", async () => {
    const c = await getQuickBooks();
    if (!c) throw new UserError("QuickBooks isn't connected.");
    const choices = await quickBooksChoices(c).catch((e) => said(e, "Try again in a minute."));
    const pick = (list: { id: string; name: string }[], name: string) => list.find((x) => x.id === String(fd.get(name) ?? "")) ?? null;
    await setQuickBooks({ autoSend: fd.get("autoSend") === "on", item: pick(choices!.items, "item"), taxCode: pick(choices!.taxCodes, "taxCode"), zeroTaxCode: pick(choices!.taxCodes, "zeroTaxCode") });
    return { toast: "QuickBooks settings saved" };
  });
}
export async function sendToQuickBooks(_: FormState, fd: FormData): Promise<FormState> {
  return run("finance", "Couldn't send to QuickBooks", async () => {
    const id = fd.get("id") ? text(fd, "id", "Invoice") : undefined;
    const n = await queueInvoices(id);
    return n ? { toast: id ? `Sending ${id} to QuickBooks` : `Sending ${plural(n, "invoice")} to QuickBooks`, detail: "It goes on in the background" } : { toast: "Nothing to send" };
  });
}
