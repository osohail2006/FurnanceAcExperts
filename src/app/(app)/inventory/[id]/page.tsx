import Link from "next/link";
import { notFound } from "next/navigation";
import { removeUnit } from "@/actions/inventory";
import ActionForm from "@/components/forms/ActionForm";
import UnitForm from "@/components/inventory/UnitForm";
import PageHeader from "@/components/layout/PageHeader";
import StatusPill from "@/components/ui/StatusPill";
import { unitName, unitStatus, warrantyRegistered } from "@/lib/equipment";
import { money } from "@/lib/format";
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
      <PageHeader eyebrow={`UNIT ${unit.id}`} title={unit.model || "Unit"} subtitle={unitName(unit)}>
        <Link className="btn ghost" href="/inventory">Back to inventory</Link>
      </PageHeader>
      <div className="row2">
        <div className="cd"><h3>Unit details</h3><UnitForm unit={unit} /></div>
        <div className="stack">
          <div className="cd">
            <h3>Status</h3>
            <div className="d-row"><span>Status</span><StatusPill status={status} /></div>
            {status !== "In stock" && <div className="d-row"><span>Warranty</span><StatusPill status={warrantyRegistered(unit) ? "Registered" : "Not registered"} /></div>}
            {unit.soldOnInvoice && <div className="d-row"><span>Sold on invoice</span><b><Link className="link" href={`/invoices/${unit.soldOnInvoice}`}>{unit.soldOnInvoice}</Link></b></div>}
            {jobs.map((j) => <div className="d-row" key={j.id}><span>Job</span><b><Link className="link" href={`/jobs/${j.id}`}>{j.id} · {j.service}</Link></b></div>)}
            <div className="d-row"><span>Cost / sell price</span><b>{unit.buyPrice === null ? "—" : money(unit.buyPrice)} / {unit.sellPrice === null ? "—" : money(unit.sellPrice)}</b></div>
          </div>
          <div className="cd">
            <h3>Delete unit</h3>
            <p className="sub small">For a unit entered by mistake. Units on an invoice or a job can&apos;t be deleted.</p>
            <ActionForm action={removeUnit} submit="Delete unit" className="form" buttonClass="btn sm danger" hidden={{ id: unit.id }} confirm={`Delete ${unitName(unit)}?`} />
          </div>
        </div>
      </div>
    </>
  );
}
