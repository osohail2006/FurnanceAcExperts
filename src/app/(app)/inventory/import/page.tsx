import Link from "next/link";
import { importUnitRows } from "@/actions/inventory";
import ImportForm from "@/components/forms/ImportForm";
import PageHeader from "@/components/layout/PageHeader";
import { requirePage } from "@/server/auth";
import { unitColumns } from "@/server/import";

export default async function ImportUnitsPage() {
  await requirePage("manage");
  return (
    <>
      <PageHeader back={{ href: "/inventory", label: "Inventory" }} eyebrow="STOCK" title="Import inventory" subtitle="Bring in the inventory check sheet. One row per unit.">
        <Link className="btn ghost" href="/inventory">Back to inventory</Link>
      </PageHeader>
      <div className="cd narrow">
        <ImportForm action={importUnitRows} columns={[...unitColumns, "Cost (optional)", "Sell price (optional)"]} what="units" />
      </div>
    </>
  );
}
