import type { LeadRow } from "@/components/leads/LeadsView";
import type { Lead } from "@/types";

export const leadRow = (l: Lead): LeadRow => ({
  id: l.id, date: l.date, who: l.name || l.phone, phone: l.phone, type: l.type, need: l.need, source: l.source, status: l.status,
  followUpOn: l.followUpOn, lostReason: l.lostReason, closedOn: l.closedOn, jobId: l.jobId, lastNote: l.notes[0]?.text ?? "",
});
