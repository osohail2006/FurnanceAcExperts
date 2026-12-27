import CustomerForm from "@/components/customers/CustomerForm";
import PageHeader from "@/components/layout/PageHeader";
import { requirePage } from "@/server/auth";
import { listCustomers } from "@/server/data/customers";

export default async function NewCustomerPage() {
  await requirePage("records");
  const leadSources = (await listCustomers()).map((c) => c.leadSource).filter(Boolean);
  return (
    <>
      <PageHeader crumbs={[{ label: "Customers", href: "/customers" }, { label: "New customer" }]} title="Add customer" subtitle="Only the name is required. The card on the right fills in as you type." />
      <CustomerForm leadSources={leadSources} />
    </>
  );
}
