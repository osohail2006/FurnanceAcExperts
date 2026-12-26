import CustomerForm from "@/components/customers/CustomerForm";
import PageHeader from "@/components/layout/PageHeader";
import { requirePage } from "@/server/auth";
import { listCustomers } from "@/server/data/customers";

export default async function NewCustomerPage() {
  await requirePage("records");
  const leadSources = (await listCustomers()).map((c) => c.leadSource).filter(Boolean);
  return (
    <>
      <PageHeader eyebrow="CUSTOMER RECORDS" title="Add customer" subtitle="Only the name is required." />
      <div className="cd narrow"><CustomerForm leadSources={leadSources} /></div>
    </>
  );
}
