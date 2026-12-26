import Link from "next/link";
import TopBar from "@/components/overview/TopBar";
import UpcomingTable from "@/components/overview/UpcomingTable";
import KpiCard from "@/components/ui/KpiCard";
import KpiRow from "@/components/ui/KpiRow";
import RevenueExpenseChart from "@/components/ui/RevenueExpenseChart";
import ServiceMixDonut from "@/components/ui/ServiceMixDonut";
import { sum } from "@/lib/billing";
import { formatMonth, formatRange, today as getToday } from "@/lib/dates";
import { money, plural } from "@/lib/format";
import { RANGES, resolveRange } from "@/lib/range";
import { monthlyPerformance, openDues, periodSummary, stockSummary, uninvoicedJobs } from "@/server/data/reports";

const icon = (paths: React.ReactNode) => <svg className="k-ico" viewBox="0 0 24 24" aria-hidden="true">{paths}</svg>;
const signed = (n: number, text: string) => `${n >= 0 ? "+" : "-"}${text} vs previous period`;

export default async function AdminOverview({ params }: { params: { range?: string; from?: string; to?: string } }) {
  const today = getToday();
  const range = resolveRange(params, today);
  const [now, before, months, dues, stock, uninvoiced] = await Promise.all([
    periodSummary(range.from, range.to), periodSummary(range.prevFrom, range.prevTo), monthlyPerformance(today),
    openDues(today), stockSummary(), uninvoicedJobs(),
  ]);
  const overdue = dues.filter((d) => d.status === "Overdue");
  const last = months[months.length - 1];
  const profitChange = now.profit - before.profit;
  const jobsChange = now.jobsCompleted - before.jobsCompleted;
  const alerts = [
    ...(overdue.length ? [{ text: `${plural(overdue.length, "invoice")} overdue (${money(sum(overdue, (d) => d.balance))})`, href: "/invoices?status=Overdue" }] : []),
    ...(uninvoiced.length ? [{ text: `${plural(uninvoiced.length, "completed job")} not invoiced yet`, href: "/invoices/new" }] : []),
    ...(stock.warrantyMissing ? [{ text: `${plural(stock.warrantyMissing, "sold unit")} without warranty registration`, href: "/inventory?warranty=Not%20registered" }] : []),
  ];

  return (
    <>
      <TopBar title="Overview" alerts={alerts} />

      <div className="controls">
        <div className="controls-left">
          <span className="chip date">{formatRange(range.from, range.to)}</span>
          {Object.entries(RANGES).map(([key, label]) => (
            <Link key={key} className={`chip${range.key === key ? " on" : ""}`} href={`/?range=${key}`} scroll={false}>{label}</Link>
          ))}
          <form className="custom-range" key={range.from + range.to}>
            <input type="date" name="from" aria-label="From" required defaultValue={range.from} />
            <input type="date" name="to" aria-label="To" required defaultValue={range.to} />
            <button className={`chip${range.key === "custom" ? " on" : ""}`}>Apply</button>
          </form>
        </div>
        <Link className="btn" href="/jobs/new">+ New Job</Link>
      </div>

      <KpiRow className="kp4">
        <KpiCard white label="Profit" value={money(now.profit)} delta={signed(profitChange, money(Math.abs(profitChange)))} down={profitChange < 0}
          icon={icon(<path d="M4 19V5m0 14h16M8 15l4-4 3 3 5-6" />)}>
          <div className="k-compare">
            <div><span>Revenue</span><b>{money(now.revenue)}</b></div>
            <div><span>Expenses</span><b>{money(now.expenses)}</b></div>
          </div>
        </KpiCard>
        <KpiCard white label="Jobs Completed" value={String(now.jobsCompleted)} delta={signed(jobsChange, String(Math.abs(jobsChange)))} down={jobsChange < 0}
          icon={icon(<path d="M4 8h16v11H4zM9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M4 13h16" />)}>
          <div className="k-compare">
            <div><span>Previous period</span><b>{before.jobsCompleted}</b></div>
            <div><span>Not invoiced</span><b>{uninvoiced.length}</b></div>
          </div>
        </KpiCard>
        <KpiCard white label="Units in Stock" value={plural(stock.inStock, "unit")} note={`${stock.sold} sold, waiting to be installed`}
          icon={icon(<path d="M12 3 3 7.5v9L12 21l9-4.5v-9L12 3ZM3 7.5 12 12l9-4.5M12 12v9" />)}>
          <div className="k-compare">
            <div><span>Stock value</span><b>{money(stock.stockValue)}</b></div>
            <div><span>Warranty to register</span><b>{stock.warrantyMissing}</b></div>
          </div>
        </KpiCard>
        <KpiCard white label="Remaining Dues" value={money(sum(dues, (d) => d.balance))} note={`${plural(dues.length, "open invoice")} · ${overdue.length} overdue`}
          icon={icon(<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9 8h6M9 12h6" />)}>
          <div className="k-list">
            {dues.slice(0, 3).map((d) => (
              <Link className="kv" key={d.id} href={`/invoices/${d.id}`}><span>{d.customer} · {d.id}</span><b>{money(d.balance)}</b></Link>
            ))}
          </div>
        </KpiCard>
      </KpiRow>

      <div className="row2 dash-row">
        <div className="cd">
          <h3>Revenue &amp; Expense Comparison</h3>
          <p className="sub small">Last {months.length} months · point at a month for details</p>
          <RevenueExpenseChart data={months} />
          <div className="legend">
            <span><i className="sw sw-a" />Monthly Revenue</span>
            <span><i className="sw sw-b" />Monthly Expenses</span>
            <span><i className="sw sw-net" />Net Profit ({money(last.revenue - last.expenses)} {formatMonth(last.month)})</span>
          </div>
        </div>
        <div className="cd">
          <h3>Jobs by Service Type</h3>
          <p className="sub small">Completed, {formatRange(range.from, range.to)}</p>
          <ServiceMixDonut data={now.serviceMix} />
        </div>
      </div>

      <UpcomingTable today={today} />
    </>
  );
}
