import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { today } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { currentUser } from "@/server/auth";
import { appUrl, sameToken, ServiceError } from "@/server/integrations";
import { finishLogin, quickBooksReady } from "@/server/quickbooks";
import { flash } from "@/server/toast";

export const dynamic = "force-dynamic";

/** QuickBooks sends the administrator back here with a code that is swapped for the connection. */
export async function GET(req: Request) {
  const user = await currentUser();
  const base = appUrl();
  const q = new URL(req.url).searchParams;
  const expected = cookies().get("qb_state")?.value;
  cookies().set("qb_state", "", { path: "/api/quickbooks", maxAge: 0 });
  const back = NextResponse.redirect(`${base}/connections`);
  if (!user || !can(user.role, "manage") || !quickBooksReady()) return back;
  const code = q.get("code"), realm = q.get("realmId"), state = q.get("state");
  if (!code || !realm || !/^\d{1,30}$/.test(realm) || !state || !expected || !sameToken(state, expected)) {
    flash({ kind: "error", title: "QuickBooks isn't connected", detail: q.get("error") === "access_denied" ? "The connection wasn't allowed in QuickBooks." : "The answer from QuickBooks didn't match this request.", fix: "Press Connect QuickBooks and try again." });
    return back;
  }
  try {
    const company = await finishLogin(base, code, realm, user.name, today());
    flash({ kind: "success", title: "QuickBooks connected", detail: company });
  } catch (e) {
    console.error("[quickbooks] connect", e);
    flash({ kind: "error", title: "QuickBooks isn't connected", detail: e instanceof ServiceError ? e.message : "Something went wrong while connecting.", fix: "Press Connect QuickBooks and try again." });
  }
  return back;
}
