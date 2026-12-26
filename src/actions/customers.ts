"use server";
import { run } from "@/server/action";
import { createCustomer, deleteCustomer, importCustomers, updateCustomer } from "@/server/data/customers";
import { optionalDate, readImport, text } from "@/server/form";
import { importReport, parseCustomers } from "@/server/import";
import type { FormState } from "@/types";

export async function saveCustomer(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", async () => {
    const id = text(fd, "id", "ID", { required: false });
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
    return `/customers?id=${customer.id}`;
  });
}

export async function removeCustomer(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", async () => {
    await deleteCustomer(text(fd, "id", "Customer"));
    return "/customers";
  });
}

export async function importCustomerRows(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", async () => {
    const { rows, problems } = parseCustomers(await readImport(fd));
    const { added, duplicates } = await importCustomers(rows);
    return { notice: importReport(added, duplicates, "customer", problems) };
  });
}
