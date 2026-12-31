import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { callsAreStale, syncCalls } from "@/server/ringcentral";

/** Reads new calls from RingCentral in the background. Does nothing if that was done a moment ago. */
export async function POST() {
  if (!(await currentUser())) return NextResponse.json({ error: "Signed out" }, { status: 401 });
  // A failure is kept with the data and shown on the Connections page.
  const added = (await callsAreStale()) ? await syncCalls().catch(() => 0) : 0;
  return NextResponse.json({ added });
}
