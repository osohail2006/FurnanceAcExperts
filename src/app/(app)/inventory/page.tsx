import Link from "next/link";
import InventoryView, { type UnitRow } from "@/components/inventory/InventoryView";
import PageHeader from "@/components/layout/PageHeader";
import KpiCard from "@/components/ui/KpiCard";
import { unitStatus, warrantyRegistered } from "@/lib/equipment";
import { can } from "@/lib/permissions";
import { requirePage } from "@/server/auth";
import { listEquipment } from "@/server/data/equipment";
import { stockSummary } from "@/server/data/reports";

export default async function InventoryPage({ searchParams }: { searchParams: { status?: string; warranty?: string } }) {
  const user = await requirePage("records");
  const manage = can(user.role, "manage");
  const finance = can(user.role, "finance");
  const [equipment, summary] = await Promise.all([listEquipment(), stockSummary()]);
  const units = equipment.map((e): UnitRow => {
    const status = unitStatus(e);
    return {
      id: e.id, date: e.date, invoiceNo: e.invoiceNo, po: e.po, model: e.model, serial: e.serial, customerAddress: e.customerAddress,
      date2: e.date2, installationDate: e.installationDate, notes: e.notes, warrantyRegistration: e.warrantyRegistration, status,
      warranty: status === "In stock" ? "In stock" : warrantyRegistered(e) ? "Registered" : "Not registered",
      // Money never reaches the browser of someone without finance access.
      ...(finance && { money: { tradeIn: e.tradeInAllowance, coolCash: e.coolCash } }),
    };
  });
  const warrantyFilter = searchParams.warranty === "Not registered" || searchParams.warranty === "Registered" ? searchParams.warranty : undefined;
  return (
    <>
      <PageHeader eyebrow="STOCK" title="Equipment inventory" subtitle="Every unit, from the day it comes in to the day it is installed." action={manage ? { label: "+ Add units", href: "/inventory/new" } : undefined}>
        <a className="btn ghost" href="/export/inventory" download>Export</a>
        {manage && <Link className="btn ghost" href="/inventory/import">Import</Link>}
      </PageHeader>
      <div className="kp kp4">
        <KpiCard label="In stock" value={String(summary.inStock)} note="Units ready to sell" />
        <KpiCard label="Sold" value={String(summary.sold)} note="Not installed yet" />
        <KpiCard label="Installed" value={String(summary.installed)} note={`${summary.total} units on file`} />
        <KpiCard white label="Warranty to register" value={String(summary.warrantyMissing)} note="Sold or installed units" />
      </div>
      <div className="cd">
        <h3>Units</h3>
        <InventoryView key={`${searchParams.status}|${warrantyFilter}`} units={units} canEdit={manage} initialStatus={searchParams.status} initialWarranty={warrantyFilter} />
        {manage && <p className="sub small">Select a serial # to edit a unit.</p>}
      </div>
    </>
  );
}
