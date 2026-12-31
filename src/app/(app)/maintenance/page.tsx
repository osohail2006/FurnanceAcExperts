import Link from "next/link";
import MaintenanceView, { type WarrantyRow } from "@/components/maintenance/MaintenanceView";
import PageHeader from "@/components/layout/PageHeader";
import DataTable from "@/components/ui/DataTable";
import KpiCard from "@/components/ui/KpiCard";
import { business } from "@/config/business";
import { unitName } from "@/lib/equipment";
import { can } from "@/lib/permissions";
import { isRunning } from "@/lib/warranty";
import { requirePage } from "@/server/auth";
import { listCustomers } from "@/server/data/customers";
import { listWarranties, maintenanceByYear, unitsWithoutWarranty } from "@/server/data/warranties";

export default async function MaintenancePage({ searchParams }: { searchParams: { status?: string } }) {
  const user = await requirePage("records");
  const [warranties, years, missing, customers] = await Promise.all([listWarranties(), maintenanceByYear(), unitsWithoutWarranty(), listCustomers()]);
  const byId = new Map(customers.map((c) => [c.id, c]));
  const rows = warranties.map((w): WarrantyRow => ({
    id: w.unitId, unit: w.unit, customer: byId.get(w.customerId)?.name ?? "Unknown", phone: byId.get(w.customerId)?.phone ?? "", start: w.start, years: w.years,
    until: w.terminatedOn ?? w.until, status: w.status, states: w.schedule.map((y) => y.state),
    dueBy: w.current?.to ?? null, servicedOn: w.current?.servicedOn ?? null, missedInARow: w.missedInARow,
  }));
  const count = (...s: string[]) => rows.filter((r) => s.includes(r.status)).length;
  const limit = business.missedYearsEndWarranty;
  return (
    <>
      <PageHeader eyebrow="WARRANTY" title="Yearly maintenance" subtitle={`Every unit sold with a warranty. ${limit} missed years in a row end the warranty.`} />
      <div className="kp kp4">
        <KpiCard white label="Under warranty" value={String(rows.filter((r) => isRunning(r.status)).length)} note="Units with a running warranty" />
        <KpiCard white label="Serviced this year" value={String(count("Serviced"))} note="Nothing to do until next year" />
        <KpiCard white label="Need a call" value={String(count("Due soon", "At risk"))} note={`${count("At risk")} at risk of losing the warranty`} />
        <KpiCard white label="Terminated" value={String(count("Terminated"))} note={`${limit} yearly services missed`} />
      </div>
      <div className="cd">
        <h3>Year by year</h3>
        <p className="sub small">Counted in the year each yearly service is due by.</p>
        <DataTable rows={years.map((y) => ({ ...y, id: String(y.year) }))} empty="No yearly services are due yet." columns={[
          { header: "Year", cell: (y) => <b>{y.year}</b> },
          { header: "Got their service", cell: (y) => <span>{y.done} <small>({y.customersDone} {y.customersDone === 1 ? "customer" : "customers"})</small></span>, num: true },
          { header: "Didn't", cell: (y) => <span>{y.missed} <small>({y.customersMissed} {y.customersMissed === 1 ? "customer" : "customers"})</small></span>, num: true },
          { header: "Still to do", cell: (y) => y.open, num: true },
          { header: "Warranties terminated", cell: (y) => y.terminated, num: true },
          { header: "Share", className: "share", cell: (y) => (
            <span className="split" role="img" aria-label={`${y.done} serviced, ${y.missed} missed, ${y.open} still to do`}>
              {y.done > 0 && <i className="s-good" style={{ flexGrow: y.done }} title={`${y.done} serviced`} />}
              {y.missed > 0 && <i className="s-bad" style={{ flexGrow: y.missed }} title={`${y.missed} missed`} />}
              {y.open > 0 && <i className="s-open" style={{ flexGrow: y.open }} title={`${y.open} still to do`} />}
            </span>
          ) },
        ]} />
        <div className="legend"><span><i className="sw s-good" />Got their service</span><span><i className="sw s-bad" />Didn&apos;t</span><span><i className="sw s-open" />Still to do</span></div>
      </div>
      <div className="cd">
        <h3>Units under warranty</h3>
        <MaintenanceView key={searchParams.status} rows={rows} initialStatus={searchParams.status} />
      </div>
      {can(user.role, "manage") && missing.length > 0 && (
        <details className="cd fold-list">
          <summary><b>{missing.length} sold {missing.length === 1 ? "unit has" : "units have"} no warranty on file</b><span>Open one to add its years</span></summary>
          <div className="fold-items">
            {missing.slice(0, 100).map((e) => <Link key={e.id} className="kv result" href={`/maintenance/${e.id}`}><b>{unitName(e)}</b><span>{e.customerAddress}</span></Link>)}
          </div>
        </details>
      )}
    </>
  );
}
