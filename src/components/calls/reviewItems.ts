import type { LogRow, ReviewItem } from "@/components/calls/CallReview";
import { callerName, showPhone } from "@/lib/callers";
import { samePhone } from "@/lib/whatsapp";
import type { Customer, Lead, PhoneCall } from "@/types";

/** Unsorted calls, one entry per number, newest first. A number's latest call says how it ended. */
export function reviewItems(calls: PhoneCall[], customers: Customer[]): ReviewItem[] {
  const items: ReviewItem[] = [];
  for (const c of calls) {
    if (c.state !== "review") continue;
    const same = c.number && items.find((i) => samePhone(i.number, c.number));
    if (same) { same.count++; continue; }
    const name = callerName(c.callerId);
    items.push({
      id: c.id, number: c.number, name, customer: customers.find((x) => samePhone(x.phone, c.number))?.name ?? null, place: name ? "" : c.callerId,
      result: c.result, at: c.at, seconds: c.seconds, answeredBy: c.answeredBy, count: 1,
    });
  }
  return items;
}
export function logRows(calls: PhoneCall[], customers: Customer[], leads: Lead[]): LogRow[] {
  const leadName = new Map(leads.map((l) => [l.id, l.name]));
  return calls.slice(0, 50).map((c) => ({
    id: c.id, at: c.at, number: c.number, result: c.result, seconds: c.seconds, answeredBy: c.answeredBy, state: c.state, leadId: c.leadId,
    who: (c.leadId && leadName.get(c.leadId)) || customers.find((x) => samePhone(x.phone, c.number))?.name || callerName(c.callerId) || showPhone(c.number) || "Private number",
  }));
}
