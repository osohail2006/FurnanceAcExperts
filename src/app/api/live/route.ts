import { NextResponse } from "next/server";
import { can } from "@/lib/permissions";
import { currentUser } from "@/server/auth";
import { callsToReview, liveCalls } from "@/server/data/calls";
import { waitingForQuickBooks } from "@/server/data/quickbooks";
import { callsAreStale } from "@/server/ringcentral";

export const dynamic = "force-dynamic";

/** What an open page asks every few seconds: is a phone ringing, are there calls to sort, is an invoice waiting to be sent. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Signed out" }, { status: 401 });
  const finance = can(user.role, "finance");
  const [calls, review, stale, waiting] = await Promise.all([liveCalls(finance), callsToReview(), callsAreStale(), finance ? waitingForQuickBooks() : 0]);
  return NextResponse.json({ calls, review, stale, waiting }, { headers: { "Cache-Control": "no-store" } });
}
