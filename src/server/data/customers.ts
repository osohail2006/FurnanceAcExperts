import "server-only";
import { toTrash } from "@/server/data/trash";
import { UserError } from "@/server/errors";
import { nextId, read, transaction, type Db } from "@/server/store";
import type { Customer } from "@/types";

export const listCustomers = async () => (await read()).customers;
export const getCustomer = async (id: string) => (await read()).customers.find((c) => c.id === id) ?? null;

export type CustomerInput = Omit<Customer, "id">;

export const createCustomer = (input: CustomerInput) =>
  transaction((db) => {
    const customer = { ...input, id: nextId(db, "C", 3) };
    db.customers.push(customer);
    return customer;
  });
export const updateCustomer = (id: string, input: CustomerInput) =>
  transaction((db) => {
    const customer = db.customers.find((c) => c.id === id);
    if (!customer) throw new UserError("This customer no longer exists.");
    return Object.assign(customer, input);
  });

/** Only a customer with no jobs, appointments or invoices can be deleted (for example after a wrong import). */
export const deleteCustomer = (id: string) =>
  transaction((db) => {
    const used = db.jobs.some((j) => j.customerId === id) || db.appointments.some((a) => a.customerId === id) || db.invoices.some((i) => i.customerId === id) || db.equipment.some((e) => e.warranty?.customerId === id);
    if (used) throw new UserError("This customer has jobs, appointments, invoices or a warranty, so they can't be deleted.", "Leave the customer on file. Only customers with no history can be deleted.");
    const customer = db.customers.find((c) => c.id === id);
    if (!customer) throw new UserError("This customer has already been deleted.", "Refresh the page to see the current list.");
    db.customers = db.customers.filter((c) => c.id !== id);
    return { name: customer.name, undo: toTrash(db, { kind: "customer", record: customer }) };
  });

const digits = (s: string) => s.replace(/\D/g, "");
const sameKey = (c: Pick<Customer, "name" | "phone" | "address">) =>
  `${c.name.trim().toLowerCase()}|${digits(c.phone)}|${c.address.trim().toLowerCase().replace(/\s+/g, " ")}`;

/** Adds imported rows in one step. A row with the same name, phone and address as an existing customer is skipped. */
export const importCustomers = (rows: CustomerInput[]) =>
  transaction((db: Db) => {
    const seen = new Set(db.customers.map(sameKey));
    let added = 0;
    for (const row of rows) {
      const key = sameKey(row);
      if (seen.has(key)) continue;
      seen.add(key);
      db.customers.push({ ...row, id: nextId(db, "C", 3) });
      added++;
    }
    return { added, duplicates: rows.length - added };
  });
