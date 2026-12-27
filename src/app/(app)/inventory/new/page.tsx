import UnitForm from "@/components/inventory/UnitForm";
import PageHeader from "@/components/layout/PageHeader";
import { requirePage } from "@/server/auth";

export default async function NewUnitPage() {
  await requirePage("manage");
  return (
    <>
      <PageHeader crumbs={[{ label: "Inventory", href: "/inventory" }, { label: "Add units" }]} title="Add units" subtitle="One unit per serial number. Everything except a model # or serial # is optional." />
      <UnitForm />
    </>
  );
}
