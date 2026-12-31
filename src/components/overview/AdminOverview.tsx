import Link from "next/link";
import TopBar from "@/components/overview/TopBar";
import DayAndActivity from "@/components/overview/DayAndActivity";
import GoalRing from "@/components/overview/GoalRing";
import KpiCard from "@/components/ui/KpiCard";
import NextUp from "@/components/overview/NextUp";
import KpiRow from "@/components/ui/KpiRow";
import FitToWindow from "@/components/ui/FitToWindow";
import RevenueChart from "@/components/ui/RevenueChart";
import RangePicker from "@/components/ui/RangePicker";
import CallOutcomes from "@/components/overview/CallOutcomes";
import MaintenanceCard from "@/components/overview/MaintenanceCard";
import ServiceMixDonut from "@/components/ui/ServiceMixDonut";
import { round2, sum } from "@/lib/billing";
import { formatLongDate, formatMonth, formatRange, greeting, monthStart, today as getToday } from "@/lib/dates";
import { season } from "@/lib/season";
import { callsToReview } from "@/server/data/calls";
import { quickBooksSummary } from "@/server/data/quickbooks";
import { holdsSlot } from "@/lib/schedule";
import { listAppointments } from "@/server/data/appointments";
import { money, plural } from "@/lib/format";
import { resolveRange } from "@/lib/range";
import { callsToReturn, leadSummary, monthlyRevenue, openDues, periodSummary, stockSummary, uninvoicedJobs } from "@/server/data/reports";
import { listWarranties, maintenanceByYear } from "@/server/data/warranties";
import { getSettings } from "@/server/data/settings";

const icon = (paths: React.ReactNode) => <svg className="k-ico" viewBox="0 0 24 24" aria-hidden="true">{paths}</svg>;
const signed = (n: number, text: string) => `${n >= 0 ? "+" : "-"}${text} vs previous period`;

export default async function AdminOverview({ params, name }: { params: { range?: string; from?: string; to?: string }; name: string }) {
  const today = getToday();
  const range = resolveRange(params, today);
  const [now, before, months, dues, stock, uninvoiced, thisMonth, settings, calls, callsBefore, toReturn, warranties, serviceYears] = await Promise.all([
    periodSummary(range.from, range.to), periodSummary(range.prevFrom, range.prevTo), monthlyRevenue(today),
    openDues(today), stockSummary(), uninvoicedJobs(), periodSummary(monthStart(today), today), getSettings(),
    leadSummary(range.from, range.to), leadSummary(range.prevFrom, range.prevTo), callsToReturn(today), listWarranties(), maintenanceByYear(),
  ]);
  const [review, quickbooks] = await Promise.all([callsToReview(), quickBooksSummary()]);
  const visitsToday = (await listAppointments()).filter((a) => a.start.startsWith(today) && holdsSlot(a)).length;
  const overdue = dues.filter((d) => d.status === "Overdue");
  const revenueChange = round2(now.revenue - before.revenue);
  const callsChange = calls.calls - callsBefore.calls;
  const due = warranties.filter((w) => w.status === "Due soon" || w.status === "At risk").length;
  const jobsChange = now.jobsCompleted - before.jobsCompleted;
  const alerts = [
    ...(review ? [{ text: `${plural(review, "phone call")} to sort`, href: "/leads" }] : []),
    ...(quickbooks.failed ? [{ text: `${plural(quickbooks.failed, "invoice")} didn't reach QuickBooks`, href: "/connections" }] : []),
    ...(toReturn ? [{ text: `${plural(toReturn, "call")} to return`, href: "/leads" }] : []),
    ...(due ? [{ text: `${plural(due, "unit")} due for yearly maintenance`, href: "/maintenance" }] : []),
    ...(overdue.length ? [{ text: `${plural(overdue.length, "invoice")} overdue (${money(sum(overdue, (d) => d.balance))})`, href: "/invoices?status=Overdue" }] : []),
    ...(uninvoiced.length ? [{ text: `${plural(uninvoiced.length, "completed job")} not invoiced yet`, href: "/invoices/new" }] : []),
    ...(stock.warrantyMissing ? [{ text: `${plural(stock.warrantyMissing, "sold unit")} without warranty registration`, href: "/inventory?warranty=Not%20registered" }] : []),
  ];

  return (
    <>
      {/* The first screen: heading, range, boxes and charts fit the window; the charts take the height that is left. */}
      <div className="fold">
      <TopBar
        eyebrow={`Overview · ${formatLongDate(today)}`}
        title={`${greeting()}, ${name.split(" ")[0]}`}
        subtitle={season(today) === "heating" ? "Heating season. Here’s how the business is doing." : "Cooling season. Here’s how the business is doing."}
        highlights={[
          visitsToday ? `${plural(visitsToday, "visit")} still to do today` : "No more visits today",
          review ? `${plural(review, "phone call")} to sort` : toReturn ? `${plural(toReturn, "call")} to return` : "No calls to return",
          uninvoiced.length ? `${plural(uninvoiced.length, "job")} ready to invoice` : "Every finished job is invoiced",
          overdue.length ? `${plural(overdue.length, "invoice")} overdue` : "Nothing overdue",
        ]}
        alerts={alerts}
        climate={season(today)}
      />

      <div className="controls">
        <RangePicker range={range} path="/" />
        <div className="btn-row wide-only"><Link className="btn ghost" href="/leads/new">+ New call</Link><Link className="btn" href="/jobs/new">+ New job</Link></div>
      </div>

      <KpiRow className="kp4">
        <KpiCard white tint="leaf" label="Net Revenue" value={money(now.revenue)} delta={signed(revenueChange, money(Math.abs(revenueChange)))} down={revenueChange < 0}
          icon={icon(<path d="M4 19V5m0 14h16M8 15l4-4 3 3 5-6" />)}>
          <div className="k-compare">
            <div><span>Invoices</span><b>{now.invoices}</b></div>
            <div><span>Money received</span><b>{money(now.collected)}</b></div>
          </div>
        </KpiCard>
        <KpiCard white tint="heat" label="Calls Received" value={String(calls.calls)} delta={signed(callsChange, String(Math.abs(callsChange)))} down={callsChange < 0}
          icon={icon(<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />)}>
          <div className="k-compare">
            <div><span>Landed</span><b>{calls.landed}</b></div>
            <div><span>Not landed</span><b>{calls.lost}</b></div>
          </div>
        </KpiCard>
        <KpiCard white tint="cool" label="Jobs Completed" value={String(now.jobsCompleted)} delta={signed(jobsChange, String(Math.abs(jobsChange)))} down={jobsChange < 0}
          icon={icon(<path d="M4 8h16v11H4zM9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M4 13h16" />)}>
          <div className="k-compare">
            <div><span>Previous period</span><b>{before.jobsCompleted}</b></div>
            <div><span>Not invoiced</span><b>{uninvoiced.length}</b></div>
          </div>
        </KpiCard>
        <KpiCard white tint="gold" label="Remaining Dues" value={money(sum(dues, (d) => d.balance))} note={`${plural(dues.length, "open invoice")} · ${overdue.length} overdue`}
          icon={icon(<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9 8h6M9 12h6" />)}>
          <div className="k-list">
            {dues.slice(0, 3).map((d) => (
              <Link className="kv" key={d.id} href={`/invoices/${d.id}`}><span>{d.customer} · {d.id}</span><b>{money(d.balance)}</b></Link>
            ))}
          </div>
        </KpiCard>
      </KpiRow>

      <FitToWindow className="row2 dash-row">
        <div className="cd">
          <div className="chart-head">
            <div>
              <h3>Net revenue by month</h3>
              <p className="sub small">Invoices issued, before tax · pick a month for the amount</p>
            </div>
            <GoalRing revenue={thisMonth.revenue} goal={settings.monthlyGoal} month={formatMonth(today).split(" ")[0]} canEdit />
          </div>
          <RevenueChart data={months} />
        </div>
        <div className="cd">
          <h3>What became of the calls</h3>
          <p className="sub small">Received {formatRange(range.from, range.to)}</p>
          <CallOutcomes data={calls} />
        </div>
      </FitToWindow>
      </div>

      <NextUp today={today} withMoney />

      <div className="row2 dash-row">
        <MaintenanceCard warranties={warranties} year={serviceYears.find((y) => y.year === +today.slice(0, 4))} />
        <div className="cd">
          <h3>Jobs by service type</h3>
          <p className="sub small">Completed, {formatRange(range.from, range.to)}</p>
          <ServiceMixDonut data={now.serviceMix} />
        </div>
      </div>

      <DayAndActivity today={today} withMoney />
    </>
  );
}
