import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { can } from "@/lib/permissions";
import { currentUser } from "@/server/auth";
import { appUrl } from "@/server/integrations";
import { loginUrl, quickBooksReady } from "@/server/quickbooks";

export const dynamic = "force-dynamic";

/** Sends the administrator to QuickBooks to allow the connection. `state` proves that the answer belongs to this request. */
export async function GET() {
  const user = await currentUser();
  const base = appUrl();
  if (!user || !can(user.role, "manage") || !quickBooksReady()) return NextResponse.redirect(`${base}/connections`);
  const state = randomBytes(24).toString("base64url");
  cookies().set("qb_state", state, { httpOnly: true, sameSite: "lax", secure: base.startsWith("https"), path: "/api/quickbooks", maxAge: 600 });
  return NextResponse.redirect(loginUrl(base, state));
}
