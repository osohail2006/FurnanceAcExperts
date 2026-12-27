"use server";
import { plural } from "@/lib/format";
import { run } from "@/server/action";
import { createCustomer, deleteCustomer, importCustomers, updateCustomer } from "@/server/data/customers";
import { optionalDate, readImport, text } from "@/server/form";
import { importReport, parseCustomers } from "@/server/import";
import type { FormState } from "@/types";

export async function saveCustomer(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  return run("records", id ? "Couldn't save the customer" : "Couldn't add the customer", async () => {
    const input = {
      name: text(fd, "name", "Name"),
      saleDate: optionalDate(fd, "saleDate", "Sale date"),
      installationDate: optionalDate(fd, "installationDate", "Installation date"),
      description: text(fd, "description", "Description", { required: false, max: 2000 }),
      leadSource: text(fd, "leadSource", "Lead source", { required: false, max: 100 }),
      phone: text(fd, "phone", "Ph", { required: false, max: 40 }),
      address: text(fd, "address", "Address", { required: false, max: 300 }),
      email: text(fd, "email", "Email ID", { required: false }),
    };
    const customer = id ? await updateCustomer(id, input) : await createCustomer(input);
    return {
      toast: id ? "Customer saved" : "Customer added", detail: customer.name, to: `/customers?id=${customer.id}`,
      link: { label: "New job for them →", href: `/jobs/new?customer=${customer.id}` },
      log: { kind: "customer", text: `${id ? "updated" : "added"} customer ${customer.name}`, href: `/customers?id=${customer.id}` },
    };
  });
}

export async function removeCustomer(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", "Couldn't delete the customer", async () => {
    const { name, undo } = await deleteCustomer(text(fd, "id", "Customer"));
    return { toast: "Customer deleted", detail: name, undo, to: "/customers", log: { kind: "customer", text: `deleted customer ${name}` } };
  });
}

export async function importCustomerRows(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", "Couldn't import the customers", async () => {
    const { rows, problems } = parseCustomers(await readImport(fd));
    const { added, duplicates } = await importCustomers(rows);
    return {
      toast: added ? `Imported ${plural(added, "customer")}` : "No new customers to import",
      detail: [duplicates && `${plural(duplicates, "customer")} already on file skipped`, problems.length && `${plural(problems.length, "value")} left blank (see the report)`].filter(Boolean).join(" · ") || undefined,
      notice: importReport(added, duplicates, "customer", problems),
      log: added ? { kind: "customer", text: `imported ${plural(added, "customer")}`, href: "/customers" } : undefined,
    };
  });
}
