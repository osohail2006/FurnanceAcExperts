import PageHeader from "@/components/layout/PageHeader";
import DataTable from "@/components/ui/DataTable";
import KpiCard from "@/components/ui/KpiCard";
import { round2, sum } from "@/lib/billing";
import { inStock } from "@/lib/equipment";
import { money, plural } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { listEquipment } from "@/server/data/equipment";
import { soldEquipment } from "@/server/data/reports";

export default async function ProfitPage() {
  await requirePage("finance");
  const [equipment, sold] = await Promise.all([listEquipment(), soldEquipment()]);
  const stock = equipment.filter(inStock);
  // In-stock units grouped by model. Units without both prices can't have an expected profit.
  const byModel = new Map<string, { model: string; units: number; priced: number; cost: number; value: number }>();
  for (const e of stock) {
    const model = e.model.trim() || "No model #";
    const row = byModel.get(model) ?? { model, units: 0, priced: 0, cost: 0, value: 0 };
    row.units += 1;
    if (e.buyPrice !== null && e.sellPrice !== null) {
      row.priced += 1;
      row.cost = round2(row.cost + e.buyPrice);
      row.value = round2(row.value + e.sellPrice);
    }
    byModel.set(model, row);
  }
  const models = Array.from(byModel.values()).sort((a, b) => a.model.localeCompare(b.model, undefined, { numeric: true }));
  const paid = sum(models, (m) => m.cost);
  const expected = sum(models, (m) => m.value - m.cost);
  const unpriced = stock.length - sum(models, (m) => m.priced);
  const earned = sum(sold, (s) => s.profit);
  const soldUnits = sum(sold, (s) => s.units);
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
        <DataTable rows={sold} empty="No equipment sold yet." footer={["Total", soldUnits, money(sum(sold, (s) => s.cost)), money(sum(sold, (s) => s.revenue)), money(earned)]} columns={[
          { header: "Model #", cell: (s) => <b>{s.model}</b> },
          { header: "Units sold", cell: (s) => s.units, num: true },
          { header: "Bought for", cell: (s) => money(s.cost), num: true },
          { header: "Sold for", cell: (s) => money(s.revenue), num: true },
          { header: "Profit", cell: (s) => <b className="good">{money(s.profit)}</b>, num: true },
        ]} />
      </div>
      <div className="cd">
        <h3>In stock</h3>
        <DataTable rows={models} empty="Nothing in stock." footer={["Total", stock.length, money(paid), money(sum(models, (m) => m.value)), money(expected)]} columns={[
          { header: "Model #", cell: (m) => <b>{m.model}</b> },
          { header: "Units", cell: (m) => (m.priced < m.units ? `${m.units} (${m.units - m.priced} unpriced)` : m.units), num: true },
          { header: "Cost", cell: (m) => money(m.cost), num: true },
          { header: "Sell value", cell: (m) => money(m.value), num: true },
          { header: "Expected profit", cell: (m) => <b className="good">{money(round2(m.value - m.cost))}</b>, num: true },
        ]} />
      </div>
    </>
  );
}
