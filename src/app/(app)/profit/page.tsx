import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader";
import DataTable from "@/components/ui/DataTable";
import KpiCard from "@/components/ui/KpiCard";
import { round2, sum } from "@/lib/billing";
import { formatShortDate } from "@/lib/dates";
import { inStock } from "@/lib/equipment";
import { money, plural } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { listEquipment } from "@/server/data/equipment";
import { soldEquipment } from "@/server/data/reports";

const byModelThenSerial = (a: { model: string; serial: string }, b: { model: string; serial: string }) =>
  a.model.localeCompare(b.model, undefined, { numeric: true }) || a.serial.localeCompare(b.serial, undefined, { numeric: true });

export default async function ProfitPage() {
  await requirePage("finance");
  const [equipment, sold] = await Promise.all([listEquipment(), soldEquipment()]);
  // One row per unit in stock. A unit without both prices has no expected profit and isn't counted in the totals.
  const stock = equipment.filter(inStock).map((e) => ({ ...e, model: e.model.trim() || "No model #" })).sort(byModelThenSerial);
  const priced = stock.filter((e) => e.buyPrice !== null && e.sellPrice !== null);
  const paid = sum(priced, (e) => e.buyPrice ?? 0);
  const value = sum(priced, (e) => e.sellPrice ?? 0);
  const expected = round2(value - paid);
  const unpriced = stock.length - priced.length;
  const earned = sum(sold, (s) => s.profit);
  const soldUnits = sum(sold, (s) => s.units);
  const serial = (id: string, s: string) => (s ? <Link className="link mono" href={`/inventory/${id}`}>{s}</Link> : "—");
  return (
    <>
      <PageHeader eyebrow="PROFIT" title="Equipment profit" subtitle="What you paid for each unit and what you make on it." action={{ label: "+ Add units", href: "/inventory/new" }} />
      <div className="kp">
        <KpiCard label="Profit earned" value={money(earned)} note={`${plural(soldUnits, "unit")} sold on invoices`} />
        <KpiCard label="Paid for units in stock" value={money(paid)} note={`${plural(stock.length, "unit")} in stock`} />
        <KpiCard white label="Expected profit" value={money(expected)} note={unpriced ? `${plural(unpriced, "unit")} without a cost or sell price not counted` : "If every unit in stock sells at its sell price"} />
      </div>
      <div className="cd">
        <h3>Sold equipment</h3>
        <DataTable rows={sold} empty="No equipment sold yet." footer={["Total", plural(soldUnits, "unit"), "", "", "", money(sum(sold, (s) => s.cost)), money(sum(sold, (s) => s.revenue)), money(earned)]} columns={[
          { header: "Model #", cell: (s) => <b>{s.model}</b> },
          { header: "Serial #", cell: (s) => serial(s.unitId, s.serial) },
          { header: "Customer", cell: (s) => s.customer || "—" },
          { header: "Invoice", cell: (s) => <Link className="link" href={`/invoices/${s.invoiceId}`}>{s.invoiceId}</Link> },
          { header: "Sold on", cell: (s) => formatShortDate(s.date) },
          { header: "Bought for", cell: (s) => money(s.cost), num: true },
          { header: "Sold for", cell: (s) => money(s.revenue), num: true },
          { header: "Profit", cell: (s) => <b className={s.profit < 0 ? "bad" : "good"}>{money(s.profit)}</b>, num: true },
        ]} />
      </div>
      <div className="cd">
        <h3>In stock</h3>
        <DataTable rows={stock} empty="Nothing in stock." footer={["Total", plural(stock.length, "unit"), "", money(paid), money(value), money(expected)]} columns={[
          { header: "Model #", cell: (e) => <b>{e.model}</b> },
          { header: "Serial #", cell: (e) => serial(e.id, e.serial) },
          { header: "Received", cell: (e) => (e.date ? formatShortDate(e.date) : "—") },
          { header: "Cost", cell: (e) => (e.buyPrice === null ? <span className="warn">Not set</span> : money(e.buyPrice)), num: true },
          { header: "Sell price", cell: (e) => (e.sellPrice === null ? <span className="warn">Not set</span> : money(e.sellPrice)), num: true },
          { header: "Expected profit", cell: (e) => (e.buyPrice === null || e.sellPrice === null ? "—" : <b className="good">{money(round2(e.sellPrice - e.buyPrice))}</b>), num: true },
        ]} />
      </div>
    </>
  );
}
