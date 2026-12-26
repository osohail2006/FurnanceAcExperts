import "server-only";
import { inStock, unitName } from "@/lib/equipment";
import { listCustomers } from "@/server/data/customers";
import { listEquipment } from "@/server/data/equipment";
import { listInvoices } from "@/server/data/invoices";
import { listJobs } from "@/server/data/jobs";
import { listTechnicians } from "@/server/data/technicians";
import type { Job } from "@/types";

/**
 * Dropdown choices for JobForm, without prices or contact details.
 * Units offered: in stock and not noted on another open job, plus the ones already on this job.
 */
export async function jobFormOptions(job?: Pick<Job, "id" | "technicianId" | "parts">) {
  const [customers, technicians, equipment, jobs, invoices] = await Promise.all([listCustomers(), listTechnicians(), listEquipment(), listJobs(), listInvoices()]);
  const invoiced = new Set(invoices.filter((i) => !i.cancelled).map((i) => i.jobId));
  const held = new Set(
    jobs.filter((j) => j.id !== job?.id && j.status !== "Cancelled" && !invoiced.has(j.id)).flatMap((j) => j.parts.map((p) => p.equipmentId)),
  );
  const mine = new Set(job?.parts.map((p) => p.equipmentId));
  return {
    customers: customers.map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
    technicians: technicians.filter((t) => t.active || t.id === job?.technicianId).map(({ id, name }) => ({ id, name })),
    units: equipment
      .filter((e) => mine.has(e.id) || (inStock(e) && !held.has(e.id)))
      .map((e) => ({ id: e.id, name: unitName(e), model: e.model || "No model #" }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
  };
}
