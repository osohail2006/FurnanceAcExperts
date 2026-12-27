import { notFound } from "next/navigation";
import { removeCustomer } from "@/actions/customers";
import CustomerForm from "@/components/customers/CustomerForm";
import ActionForm from "@/components/forms/ActionForm";
import PageHeader from "@/components/layout/PageHeader";
import { requirePage } from "@/server/auth";
import { getCustomer, listCustomers } from "@/server/data/customers";

export default async function EditCustomerPage({ params }: { params: { id: string } }) {
  await requirePage("records");
  const customer = await getCustomer(params.id);
  if (!customer) notFound();
  const leadSources = (await listCustomers()).map((c) => c.leadSource).filter(Boolean);
  return (
    <>
      <PageHeader crumbs={[{ label: "Customers", href: "/customers" }, { label: customer.name, href: `/customers?id=${customer.id}` }, { label: "Edit" }]} title={`Edit ${customer.name}`} subtitle="Update this customer's details." />
      <CustomerForm customer={customer} leadSources={leadSources} />
      <div className="danger-zone">
        <div><b>Delete this customer</b><span>Only possible when they have no jobs, appointments or invoices.</span></div>
        <ActionForm action={removeCustomer} submit="Delete customer" className="form cancel" buttonClass="btn sm danger" hidden={{ id: customer.id }}
          confirm={`Delete ${customer.name}? This only works if they have no jobs, appointments or invoices.`} />
      </div>
    </>
  );
}
