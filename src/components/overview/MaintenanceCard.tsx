import Link from "next/link";
import StatusPill from "@/components/ui/StatusPill";
import { formatDate } from "@/lib/dates";
import { listCustomers } from "@/server/data/customers";
import type { MaintenanceYear, WarrantyRecord } from "@/server/data/warranties";

/** Who needs their yearly maintenance next, and how this year is going. */
export default async function MaintenanceCard({ warranties, year }: { warranties: WarrantyRecord[]; year?: MaintenanceYear }) {
  const names = new Map((await listCustomers()).map((c) => [c.id, c.name]));
  const next = warranties
    .filter((w) => w.current?.state === "due")
    .sort((a, b) => Number(b.status === "At risk") - Number(a.status === "At risk") || a.current!.to.localeCompare(b.current!.to))
    .slice(0, 5);
  return (
    <div className="cd">
      <div className="cd-head"><h3>Yearly maintenance</h3><Link className="link" href="/maintenance">All units →</Link></div>
      <p className="sub small">{year ? `${year.year}: ${year.done} got their service, ${year.missed} didn't, ${year.open} still to do.` : "No yearly service is due this year."}</p>
      {next.map((w) => (
        <Link key={w.unitId} className="kv result due-row" href={`/maintenance/${w.unitId}`}>
          <span><b>{names.get(w.customerId) ?? "Unknown"}</b><small>{w.unit}</small></span>
          <span className="d-end"><small>by {formatDate(w.current!.to)}</small><StatusPill status={w.status} /></span>
        </Link>
      ))}
      {next.length === 0 && <p className="sub small">Everyone is up to date.</p>}
    </div>
  );
}
