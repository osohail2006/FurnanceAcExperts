import "server-only";
import { customerChoices } from "@/components/forms/customerChoices";
import { today } from "@/lib/dates";
import { inStock, unitName } from "@/lib/equipment";
import { holdsSlot } from "@/lib/schedule";
import { listAppointments } from "@/server/data/appointments";
import { listEquipment } from "@/server/data/equipment";
import { listInvoices } from "@/server/data/invoices";
import { listJobs } from "@/server/data/jobs";
import { listTechnicians } from "@/server/data/technicians";
import type { Job } from "@/types";

/**
 * Choices for JobForm. Units offered: in stock and not noted on another open job, plus the ones already on this job.
 * `withMoney` (admins only) adds unit cost and price and customers' unpaid balances; everything here reaches the browser.
 */
export async function jobFormOptions(job?: Pick<Job, "id" | "technicianId" | "parts">, withMoney = false) {
  const [customers, technicians, equipment, jobs, invoices, appointments] = await Promise.all([
    customerChoices(withMoney), listTechnicians(), listEquipment(), listJobs(), listInvoices(), listAppointments(),
  ]);
  const invoiced = new Set(invoices.filter((i) => !i.cancelled).map((i) => i.jobId));
  const held = new Set(
    jobs.filter((j) => j.id !== job?.id && j.status !== "Cancelled" && !invoiced.has(j.id)).flatMap((j) => j.parts.map((p) => p.equipmentId)),
  );
  const mine = new Set(job?.parts.map((p) => p.equipmentId));
  // Visits booked per technician per day, to show who is free on the chosen date.
  const visits: Record<string, Record<string, number>> = {};
  for (const a of appointments.filter(holdsSlot)) {
    const day = a.start.slice(0, 10);
    (visits[a.technicianId] ??= {})[day] = (visits[a.technicianId]?.[day] ?? 0) + 1;
  }
  return {
    today: today(),
    withMoney,
    customers,
    technicians: technicians
      .filter((t) => t.active || t.id === job?.technicianId)
      .map(({ id, name, services }) => ({ id, name, services, visits: visits[id] ?? {} })),
    units: equipment
      .filter((e) => mine.has(e.id) || (inStock(e) && !held.has(e.id)))
      .map((e) => ({ id: e.id, name: unitName(e), model: e.model || "No model #", ...(withMoney ? { cost: e.buyPrice, price: e.sellPrice } : {}) }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
  };
}
