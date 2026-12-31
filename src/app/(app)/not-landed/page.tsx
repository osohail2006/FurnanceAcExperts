import LeadsView from "@/components/leads/LeadsView";
import { leadRow } from "@/components/leads/leadRows";
import PageHeader from "@/components/layout/PageHeader";
import { today as getToday } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { listLeads } from "@/server/data/leads";
import { LOST_REASONS } from "@/types";

export default async function NotLandedPage() {
  await requirePage("records");
  const lost = (await listLeads()).filter((l) => l.status === "Not landed");
  const reasons = LOST_REASONS.map((reason) => ({ reason, n: lost.filter((l) => l.lostReason === reason).length })).filter((r) => r.n).sort((a, b) => b.n - a.n);
  const top = reasons[0]?.n ?? 1;
  return (
    <>
      <PageHeader eyebrow="CALLS & LEADS" title="Not landed" subtitle="Everyone who called but didn't become a job, and why. Open one to call again or land it after all." />
      {reasons.length > 0 && (
        <div className="cd">
          <h3>Why they didn&apos;t go ahead</h3>
          <ul className="bars">
            {reasons.map((r) => <li key={r.reason}><span>{r.reason}</span><i><u style={{ width: `${(r.n / top) * 100}%` }} /></i><b>{r.n}</b></li>)}
          </ul>
        </div>
      )}
      <div className="cd"><LeadsView lost leads={lost.map(leadRow)} today={getToday()} /></div>
    </>
  );
}
