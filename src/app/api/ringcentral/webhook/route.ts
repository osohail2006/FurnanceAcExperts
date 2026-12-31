import { handleEvent, isFromRingCentral } from "@/server/ringcentral";

export const dynamic = "force-dynamic";
const JSON_TYPE = { "Content-Type": "application/json" };

/**
 * RingCentral posts here when a phone rings, is answered or hung up. When the subscription is made it first sends a
 * Validation-Token that has to be sent back. Every later event carries our own token; anything else is refused.
 */
export async function POST(req: Request) {
  const validation = req.headers.get("validation-token");
  if (validation) return new Response("", { status: 200, headers: { ...JSON_TYPE, "Validation-Token": validation.slice(0, 200) } });
  if (!isFromRingCentral(req.headers.get("verification-token"))) return new Response("{}", { status: 401, headers: JSON_TYPE });
  const text = await req.text();
  if (text.length < 200_000) {
    try {
      await handleEvent(JSON.parse(text));
    } catch (e) {
      console.error("[ringcentral] event", e);
    }
  }
  return new Response("{}", { status: 200, headers: JSON_TYPE });
}
