import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import { headers } from "next/headers";
import { usingDemoData } from "@/server/data/users";
import { UserError } from "@/server/errors";

// Shared by the RingCentral and QuickBooks connections: secrets, addresses and careful web requests.

const secret = () => {
  const s = process.env.SESSION_SECRET ?? "";
  if (s.length < 32) throw new UserError("SESSION_SECRET is not set, so a connection can't be stored safely.", "Add a random SESSION_SECRET of 32+ characters to the environment variables and restart the app.");
  return s;
};
export const secretReady = () => (process.env.SESSION_SECRET ?? "").length >= 32;
/** Pretend connections are offered only on demo data, never next to real records. */
export const demoAllowed = usingDemoData;

/** A token made from SESSION_SECRET, so nothing extra has to be stored. */
export const derivedToken = (purpose: string) => createHmac("sha256", secret()).update(purpose).digest("hex");
export const sameToken = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

const key = () => createHash("sha256").update(`connections:${secret()}`).digest();
export function encrypt(value: unknown) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}
export function decrypt<T>(text: string): T {
  const [iv, tag, body] = text.split(".").map((p) => Buffer.from(p, "base64url"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return JSON.parse(Buffer.concat([d.update(body), d.final()]).toString("utf8")) as T;
}

/** The app's public address: APP_URL, or the address this request came in on. */
export function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");
  const h = headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (/^(localhost|127\.)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

/** An answer from another service that wasn't a success. `retry` = worth trying again by itself later. */
export class ServiceError extends Error {
  constructor(message: string, readonly status: number, readonly body = "", readonly retry = false) {
    super(message);
  }
}
/** fetch with a time limit that turns every failure into a ServiceError with a readable message. */
export async function request(service: string, url: string, init: RequestInit = {}, ms = 12_000): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(ms) });
  } catch (e) {
    throw new ServiceError((e as Error).name === "TimeoutError" ? `${service} didn't answer in time.` : `${service} can't be reached right now.`, 0, "", true);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new ServiceError(res.status === 429 ? `${service} asked us to slow down.` : `${service} answered with error ${res.status}.`, res.status, body, res.status === 429 || res.status >= 500);
  }
  return res;
}
