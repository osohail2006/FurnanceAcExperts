import type { Role } from "@/types";

/**
 * records - view and enter leads, customers, jobs, appointments and yearly services; view stock counts
 * finance - revenue, invoices, payments, buy/sell prices
 * manage  - change stock, warranties, technicians and users
 */
export type Permission = "records" | "finance" | "manage";

const granted: Record<Role, Permission[]> = {
  admin: ["records", "finance", "manage"],
  data_entry: ["records"],
};

export const roleLabel: Record<Role, string> = { admin: "Administrator", data_entry: "Data entry" };
export const can = (role: Role, permission: Permission) => granted[role].includes(permission);
