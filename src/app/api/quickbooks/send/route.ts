import { NextResponse } from "next/server";
import { can } from "@/lib/permissions";
import { currentUser } from "@/server/auth";
import { sendNext } from "@/server/quickbooks";

export const maxDuration = 60;

/** Sends one waiting invoice to QuickBooks. An open page of an administrator calls this until nothing is waiting. */
export async function POST() {
  const user = await currentUser();
  if (!user || !can(user.role, "finance")) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  return NextResponse.json({ sent: await sendNext() });
}
