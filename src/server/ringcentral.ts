import "server-only";
import { business } from "@/config/business";
import { demoStep, getPhone, liveEvent, saveSync, setPhone, type NewCall } from "@/server/data/calls";
import { demoAllowed, derivedToken, request, sameToken, secretReady, ServiceError } from "@/server/integrations";
import type { CallResult } from "@/types";

/**
 * RingCentral, read only: the company's call log (who called, when, how long, answered or missed) and, once the app
 * is on a public address, live events for the pop-up while a phone rings. No recordings and nothing is changed there.
 *
 * Needs an app in the RingCentral developer console with JWT login and the permissions Read Call Log, and for the
 * live pop-up Call Control and Webhook Subscriptions. The JWT must belong to an administrator, because only they see everyone's calls.
 */
const SERVER = (process.env.RINGCENTRAL_SERVER || "https://platform.ringcentral.com").replace(/\/+$/, "");
export const RC_KEYS = ["RINGCENTRAL_CLIENT_ID", "RINGCENTRAL_CLIENT_SECRET", "RINGCENTRAL_JWT"] as const;
export const ringCentralReady = () => RC_KEYS.every((k) => process.env[k]) && secretReady();
/** real = keys are set, demo = pretend calls on demo data, off = nothing connected. */
export const phoneMode = (): "real" | "demo" | "off" => (ringCentralReady() ? "real" : demoAllowed ? "demo" : "off");

const EVENTS = "/restapi/v1.0/account/~/telephony/sessions";
const FIRST_DAYS = 7;
const OVERLAP_MS = 2 * 60 * 60_000;
/** Calls are read again when the last time is older than this. */
const STALE_MS = 3 * 60_000;
const SUBSCRIBE_SECONDS = 7 * 86400;

const g = globalThis as typeof globalThis & { __rcToken?: { value: string; until: number }; __rcSync?: Promise<number> };

async function token(renew = false) {
  if (!renew && g.__rcToken && g.__rcToken.until > Date.now()) return g.__rcToken.value;
  const res = await request("RingCentral", `${SERVER}/restapi/oauth/token`, {
    method: "POST",
    headers: {
      Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${process.env.RINGCENTRAL_CLIENT_ID}:${process.env.RINGCENTRAL_CLIENT_SECRET}`).toString("base64")}`,
    },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: process.env.RINGCENTRAL_JWT ?? "" }),
  }).catch((e) => {
    if (e instanceof ServiceError && (e.status === 400 || e.status === 401)) throw new ServiceError("RingCentral refused the keys. Check the client ID, client secret and JWT.", e.status, e.body);
    throw e;
  });
  const data = (await res.json()) as { access_token: string; expires_in: number };
  g.__rcToken = { value: data.access_token, until: Date.now() + (data.expires_in - 120) * 1000 };
  return data.access_token;
}
async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const send = async (renew: boolean) => request("RingCentral", `${SERVER}${path}`, {
    method,
    headers: { Accept: "application/json", Authorization: `Bearer ${await token(renew)}`, ...(body !== undefined && { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let res: Response;
  try {
    res = await send(false).catch((e) => {
      if (e instanceof ServiceError && e.status === 401) return send(true);
      throw e;
    });
  } catch (e) {
    if (e instanceof ServiceError && e.status === 403) throw new ServiceError("RingCentral says this app or user isn't allowed to do that. Check the app's permissions and that the JWT belongs to an administrator.", 403, e.body);
    throw e;
  }
  return (res.status === 204 ? {} : await res.json()) as T;
}

/* ---------- The call log ---------- */

type Party = { phoneNumber?: string; extensionNumber?: string; name?: string };
type LogLeg = { result?: string; to?: Party };
export type LogRecord = { id: string; sessionId?: string; telephonySessionId?: string; startTime: string; duration?: number; type?: string; direction?: string; result?: string; from?: Party; to?: Party; legs?: LogLeg[] };

const ANSWERED = /^(accepted|call connected|received)$/i;
const local = (iso: string) => {
  const [d, t] = new Intl.DateTimeFormat("sv-SE", { timeZone: business.timeZone, dateStyle: "short", timeStyle: "short" }).format(new Date(iso)).split(" ");
  return `${d}T${t}`;
};
/** One call-log record as this app keeps it, or null for calls that aren't from outside. */
export function readRecord(r: LogRecord): NewCall | null {
  if (r.direction !== "Inbound" || (r.type && r.type !== "Voice")) return null;
  if (!r.from?.phoneNumber && r.from?.extensionNumber) return null; // a colleague calling
  const result: CallResult = /voice ?mail/i.test(r.result ?? "") ? "Voicemail" : ANSWERED.test(r.result ?? "") ? "Answered" : "Missed";
  const leg = r.legs?.find((l) => ANSWERED.test(l.result ?? "") && l.to?.name);
  return {
    sessionId: r.telephonySessionId || r.sessionId || r.id, at: local(r.startTime), number: r.from?.phoneNumber ?? "", callerId: (r.from?.name ?? "").slice(0, 100),
    result, seconds: Math.max(0, Math.round(r.duration ?? 0)), answeredBy: result === "Answered" ? (leg?.to?.name ?? r.to?.name ?? "").slice(0, 100) : "",
  };
}

/** Reads new calls into the review list. Safe to run as often as you like. Returns how many are new to review. */
export function syncCalls(): Promise<number> {
  g.__rcSync ??= doSync().finally(() => { g.__rcSync = undefined; });
  return g.__rcSync;
}
async function doSync() {
  const { lastSyncAt } = await getPhone();
  const started = new Date();
  const from = lastSyncAt ? new Date(Date.parse(lastSyncAt) - OVERLAP_MS) : new Date(started.getTime() - FIRST_DAYS * 86400000);
  try {
    const calls: NewCall[] = [];
    for (let page = 1; page <= 20; page++) {
      const query = new URLSearchParams({ direction: "Inbound", type: "Voice", view: "Detailed", dateFrom: from.toISOString(), perPage: "250", page: String(page) });
      const data = await api<{ records?: LogRecord[]; navigation?: { nextPage?: unknown } }>("GET", `/restapi/v1.0/account/~/call-log?${query}`);
      for (const r of data.records ?? []) {
        const call = readRecord(r);
        if (call) calls.push(call);
      }
      if (!data.navigation?.nextPage) break;
    }
    const added = await saveSync(calls, started.toISOString());
    await renewLive().catch((e) => console.error("[ringcentral] live events", e));
    return added;
  } catch (e) {
    console.error("[ringcentral]", e instanceof ServiceError ? `${e.message} ${e.body.slice(0, 500)}` : e);
    await setPhone({ lastError: e instanceof ServiceError ? e.message : "Reading the calls failed." });
    throw e;
  }
}
export async function callsAreStale() {
  if (phoneMode() !== "real") return false;
  const { lastSyncAt } = await getPhone();
  return !lastSyncAt || Date.now() - Date.parse(lastSyncAt) > STALE_MS;
}

/* ---------- Live events (needs a public https address) ---------- */

const webhookToken = () => derivedToken("ringcentral-webhook");
type Subscription = { id: string; expirationTime: string };
const subscription = (address: string) => ({
  eventFilters: [EVENTS], expiresIn: SUBSCRIBE_SECONDS,
  deliveryMode: { transportType: "WebHook", address, verificationToken: webhookToken() },
});
export async function startLive(base: string) {
  const address = `${base}/api/ringcentral/webhook`;
  await stopLive().catch(() => {});
  const s = await api<Subscription>("POST", "/restapi/v1.0/subscription", subscription(address));
  await setPhone({ webhook: { id: s.id, address, expiresAt: s.expirationTime } });
}
export async function stopLive() {
  const { webhook } = await getPhone();
  if (!webhook) return;
  await api("DELETE", `/restapi/v1.0/subscription/${webhook.id}`).catch((e) => {
    if (!(e instanceof ServiceError && e.status === 404)) throw e;
  });
  await setPhone({ webhook: null, live: [] });
}
/** RingCentral ends a subscription after a week, so it is renewed (or made again) in the last days. */
async function renewLive() {
  const { webhook } = await getPhone();
  if (!webhook || Date.parse(webhook.expiresAt) - Date.now() > 3 * 86400000) return;
  const s = await api<Subscription>("PUT", `/restapi/v1.0/subscription/${webhook.id}`, subscription(webhook.address)).catch((e) => {
    if (e instanceof ServiceError && e.status === 404) return api<Subscription>("POST", "/restapi/v1.0/subscription", subscription(webhook.address));
    throw e;
  });
  await setPhone({ webhook: { ...webhook, id: s.id, expiresAt: s.expirationTime } });
}

export const isFromRingCentral = (header: string | null) => !!header && ringCentralReady() && sameToken(header, webhookToken());

type SessionEvent = { body?: { telephonySessionId?: string; parties?: { id?: string; direction?: string; from?: Party; status?: { code?: string } }[] } };
export async function handleEvent(event: SessionEvent) {
  const sessionId = event.body?.telephonySessionId;
  if (!sessionId) return;
  for (const p of event.body?.parties ?? []) {
    if (p.direction !== "Inbound" || (!p.from?.phoneNumber && p.from?.extensionNumber)) continue;
    const code = p.status?.code ?? "";
    const state = code === "Setup" || code === "Proceeding" ? "ringing" : code === "Answered" || code === "Hold" || code === "Parked" ? "answered" : "ended";
    await liveEvent({ sessionId, number: p.from?.phoneNumber ?? "", callerId: p.from?.name ?? "", party: p.id ?? "1", state });
  }
}

/* ---------- Demo ---------- */

const DEMO_CALLERS: [string, string][] = [["437-555-0162", "SINGH HARPREET"], ["416-555-0151", "RAHMAN A"], ["905-555-0193", "MISSISSAUGA ON"], ["416-555-0142", "BROOKS HANNAH"], ["647-555-0129", "MORETTI LUCA"]];
/** A pretend call that rings for real in the app: ringing, then answered or missed by the buttons on the pop-up. */
export async function demoRing() {
  const { calls } = await getPhone();
  const made = calls.filter((c) => c.sessionId.startsWith("sim-")).length;
  const [number, callerId] = DEMO_CALLERS[made % DEMO_CALLERS.length];
  await setPhone({ live: [] });
  await liveEvent({ sessionId: `sim-${Date.now()}`, number, callerId, party: "1", state: "ringing" });
}
export const demoAnswer = (sessionId: string, step: "answer" | "miss" | "end", by: string) => demoStep(sessionId, step, by, local);
