import Link from "next/link";
import { notFound } from "next/navigation";
import { removeUnit } from "@/actions/inventory";
import ActionForm from "@/components/forms/ActionForm";
import UnitForm from "@/components/inventory/UnitForm";
import PageHeader from "@/components/layout/PageHeader";
import TrackRecent from "@/components/ui/TrackRecent";
import { unitName, unitStatus } from "@/lib/equipment";
import { requirePage } from "@/server/auth";
import { getEquipment } from "@/server/data/equipment";
import { listJobs } from "@/server/data/jobs";

export default async function UnitPage({ params }: { params: { id: string } }) {
  await requirePage("manage");
  const unit = await getEquipment(params.id);
  if (!unit) notFound();
  const jobs = (await listJobs()).filter((j) => j.parts.some((p) => p.equipmentId === unit.id));
  const status = unitStatus(unit);
  return (
    <>
      <TrackRecent href={`/inventory/${unit.id}`} label={unitName(unit)} sub={status} kind="unit" />
      <PageHeader crumbs={[{ label: "Inventory", href: "/inventory" }, { label: unitName(unit) }]} title={unit.model || "Unit"} subtitle={`${unitName(unit)} · ${status}`} />
      <UnitForm unit={unit} />
      {(unit.soldOnInvoice || jobs.length > 0 || status !== "In stock") && (
        <div className="linked">
          <b>Linked records</b>
          {unit.soldOnInvoice && <Link className="sum-chip" href={`/invoices/${unit.soldOnInvoice}`}>Sold on {unit.soldOnInvoice} →</Link>}
          <Link className="sum-chip" href={`/maintenance/${unit.id}`}>Warranty &amp; yearly maintenance →</Link>
          {jobs.map((j) => <Link key={j.id} className="sum-chip" href={`/jobs/${j.id}`}>{j.id} · {j.service} →</Link>)}
        </div>
      )}
      <div className="danger-zone">
        <div><b>Delete this unit</b><span>For a unit entered by mistake. Units on an invoice or a job can&apos;t be deleted.</span></div>
        <ActionForm action={removeUnit} submit="Delete unit" className="form cancel" buttonClass="btn sm danger" hidden={{ id: unit.id }} confirm={`Delete ${unitName(unit)}?`} />
      </div>
    </>
  );
}
