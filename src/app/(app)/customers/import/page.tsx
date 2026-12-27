import Link from "next/link";
import { importCustomerRows } from "@/actions/customers";
import ImportForm from "@/components/forms/ImportForm";
import PageHeader from "@/components/layout/PageHeader";
import { requirePage } from "@/server/auth";
import { customerColumns } from "@/server/import";

export default async function ImportCustomersPage() {
  await requirePage("records");
  return (
    <>
      <PageHeader back={{ href: "/customers", label: "Customers" }} eyebrow="CUSTOMER RECORDS" title="Import customers" subtitle="Bring in the customer list from the old spreadsheet.">
        <Link className="btn ghost" href="/customers">Back to customers</Link>
      </PageHeader>
      <div className="cd narrow"><ImportForm action={importCustomerRows} columns={customerColumns} what="customers" /></div>
    </>
  );
}
