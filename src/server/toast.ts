import "server-only";
import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import type { Toast } from "@/types";

/** Name of the short-lived cookie that carries the toast to the page shown next (it survives redirects). */
export const TOAST_COOKIE = "toast";

/** Queues the toast to pop up on the next page the person sees. One per request; the last one wins. */
export function flash(toast: Omit<Toast, "id">) {
  const value = Buffer.from(JSON.stringify({ ...toast, id: randomBytes(6).toString("hex") })).toString("base64url");
  // Readable by the page script (not httpOnly) so it can show and then delete it. It holds no secrets.
  cookies().set(TOAST_COOKIE, value, { path: "/", maxAge: 60, sameSite: "lax" });
}
