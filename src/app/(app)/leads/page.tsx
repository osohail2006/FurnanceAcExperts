import Link from "next/link";
import CallReview from "@/components/calls/CallReview";
import { logRows, reviewItems } from "@/components/calls/reviewItems";
import LeadsView from "@/components/leads/LeadsView";
import { leadRow } from "@/components/leads/leadRows";
import PageHeader from "@/components/layout/PageHeader";
import KpiCard from "@/components/ui/KpiCard";
import RangePicker from "@/components/ui/RangePicker";
import { today as getToday } from "@/lib/dates";
import { resolveRange } from "@/lib/range";
import { can } from "@/lib/permissions";
import { requirePage } from "@/server/auth";
import { getPhone } from "@/server/data/calls";
import { listCustomers } from "@/server/data/customers";
import { listLeads } from "@/server/data/leads";
import { leadSummary } from "@/server/data/reports";
import { phoneMode } from "@/server/ringcentral";

export default async function LeadsPage({ searchParams }: { searchParams: { range?: string; from?: string; to?: string; status?: string } }) {
  const user = await requirePage("records");
  const today = getToday();
  const range = resolveRange(searchParams, today);
  const [leads, now, phone, customers] = await Promise.all([listLeads(), leadSummary(range.from, range.to), getPhone(), listCustomers()]);
  return (
    <>
      <PageHeader eyebrow="CALLS & LEADS" title="Calls & leads" subtitle="Log every call, then land it as a job or note why it didn't go ahead." action={{ label: "+ New call", href: "/leads/new" }}>
        <a className="btn ghost" href="/export/calls" download>Export</a>
        <Link className="btn ghost" href="/not-landed">Not landed list</Link>
      </PageHeader>
      <CallReview items={reviewItems(phone.calls, customers)} log={logRows(phone.calls, customers, leads)} ignored={phone.ignored} mode={phoneMode()} today={today} canConnect={can(user.role, "manage")} error={phone.lastError} />
      <div className="controls"><RangePicker range={range} path="/leads" /></div>
      <div className="kp kp4">
        <KpiCard white label="Calls received" value={String(now.calls)} note="In this period" />
        <KpiCard white label="Landed as jobs" value={String(now.landed)} note={now.rate === null ? "None decided yet" : `${now.rate}% of the decided calls`} />
        <KpiCard white label="Not landed" value={String(now.lost)} note="With the reason on file" />
        <KpiCard white label="Still open" value={String(now.open)} note="New or waiting for a call back" />
      </div>
      <div className="cd">
        <h3>All calls</h3>
        <LeadsView key={searchParams.status} leads={leads.map(leadRow)} today={today} initialStatus={searchParams.status} />
      </div>
    </>
  );
}
