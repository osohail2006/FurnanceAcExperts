import "server-only";
import { unitName } from "@/lib/equipment";
import { today } from "@/lib/dates";
import { assessWarranty, isRunning, type Assessment } from "@/lib/warranty";
import { toTrash } from "@/server/data/trash";
import { UserError } from "@/server/errors";
import { nextId, read, transaction, type Db } from "@/server/store";

export type Visit = { date: string; jobId: string | null; serviceId: string | null; notes: string };
export type Warranty = { unitId: string; unit: string; customerId: string; start: string; years: number; jobId: string | null; visits: Visit[] };
export type WarrantyRecord = Warranty & Assessment;

/**
 * Every unit under a warranty. Nothing is stored twice: the warranty comes from the completed job that installed the unit
 * (or was entered by hand for older units), and its services from completed Maintenance jobs plus those recorded by hand.
 */
export function warrantiesOf(db: Db): Map<string, Warranty> {
  const units = new Map(db.equipment.map((e) => [e.id, e]));
  const visits = new Map<string, Visit[]>();
  const addVisit = (unitId: string, v: Visit) => { const list = visits.get(unitId); if (list) list.push(v); else visits.set(unitId, [v]); };
  for (const s of db.services) addVisit(s.equipmentId, { date: s.date, jobId: null, serviceId: s.id, notes: s.notes });

  const found = new Map<string, Warranty>();
  for (const e of db.equipment) if (e.warranty) found.set(e.id, { unitId: e.id, unit: unitName(e), ...e.warranty, jobId: null, visits: [] });
  for (const j of db.jobs) {
    if (j.status !== "Completed") continue;
    for (const p of j.parts) {
      const unit = units.get(p.equipmentId);
      const earlier = found.get(p.equipmentId);
      if (unit && p.warrantyYears > 0 && !(earlier?.jobId && earlier.start > j.date))
        found.set(unit.id, { unitId: unit.id, unit: unitName(unit), customerId: j.customerId, start: j.date, years: p.warrantyYears, jobId: j.id, visits: [] });
    }
    for (const id of j.serviced) addVisit(id, { date: j.date, jobId: j.id, serviceId: null, notes: j.service });
  }
  for (const w of found.values()) w.visits = (visits.get(w.unitId) ?? []).sort((a, b) => b.date.localeCompare(a.date));
  return found;
}

// Worked out once per version of the data: read() returns the same object until something changes.
const cache = new WeakMap<Db, { day: string; list: WarrantyRecord[] }>();

export async function listWarranties(): Promise<WarrantyRecord[]> {
  const db = await read();
  const day = today();
  const hit = cache.get(db);
  if (hit?.day === day) return hit.list;
  const list = Array.from(warrantiesOf(db).values()).map((w) => ({ ...w, ...assessWarranty(w, w.visits.map((v) => v.date), day) }));
  cache.set(db, { day, list });
  return list;
}
export const getWarranty = async (unitId: string) => (await listWarranties()).find((w) => w.unitId === unitId) ?? null;

export type MaintenanceYear = { year: number; done: number; missed: number; open: number; terminated: number; customersDone: number; customersMissed: number };

/** Yearly services by the calendar year they were due in, newest first. */
export async function maintenanceByYear(): Promise<MaintenanceYear[]> {
  const rows = new Map<number, MaintenanceYear & { doneBy: Set<string>; missedBy: Set<string> }>();
  const row = (year: number) => {
    let r = rows.get(year);
    if (!r) rows.set(year, (r = { year, done: 0, missed: 0, open: 0, terminated: 0, customersDone: 0, customersMissed: 0, doneBy: new Set(), missedBy: new Set() }));
    return r;
  };
  for (const w of await listWarranties()) {
    for (const y of w.schedule) {
      if (y.state === "void" || y.state === "upcoming") continue;
      const r = row(+y.to.slice(0, 4));
      if (y.state === "done") { r.done++; r.doneBy.add(w.customerId); }
      else if (y.state === "missed") { r.missed++; r.missedBy.add(w.customerId); }
      else r.open++;
    }
    if (w.terminatedOn) row(+w.terminatedOn.slice(0, 4)).terminated++;
  }
  return Array.from(rows.values()).sort((a, b) => b.year - a.year).map(({ doneBy, missedBy, ...r }) => ({ ...r, customersDone: doneBy.size, customersMissed: missedBy.size }));
}

/** Sold or installed units that nobody has given a warranty yet. */
export async function unitsWithoutWarranty() {
  const db = await read();
  const covered = new Set((await listWarranties()).map((w) => w.unitId));
  return db.equipment.filter((e) => !covered.has(e.id) && (e.installationDate || e.soldOnInvoice || e.customerAddress.trim()));
}

export const recordService = (unitId: string, date: string, notes: string) =>
  transaction((db) => {
    const w = warrantiesOf(db).get(unitId);
    if (!w) throw new UserError("This unit has no warranty on file.", "Add its warranty first, then record the service.");
    const day = today();
    if (date > day) throw new UserError("The service date can't be in the future.", "Pick today or an earlier date. For a visit still to come, book an appointment.");
    if (date < w.start) throw new UserError(`The service can't be before the warranty started (${w.start}).`);
    if (w.visits.some((v) => v.date === date)) throw new UserError("A service is already recorded for that day.");
    const service = { id: nextId(db, "S"), equipmentId: unitId, date, notes };
    db.services.push(service);
    const { status } = assessWarranty(w, [...w.visits.map((v) => v.date), date], day);
    return { id: service.id, unit: w.unit, running: isRunning(status) };
  });
export const removeService = (id: string) =>
  transaction((db) => {
    const service = db.services.find((s) => s.id === id);
    if (!service) throw new UserError("This service has already been removed.", "Refresh the page to see the current list.");
    db.services = db.services.filter((s) => s !== service);
    return { service, undo: toTrash(db, { kind: "service", record: service }) };
  });

/** Years 0 takes the warranty off. A warranty that came from a job keeps that job's customer and start; only its years change. */
export const setWarranty = (unitId: string, input: { customerId: string; start: string; years: number }) =>
  transaction((db) => {
    const unit = db.equipment.find((e) => e.id === unitId);
    if (!unit) throw new UserError("This unit no longer exists.");
    const jobId = warrantiesOf(db).get(unitId)?.jobId;
    if (jobId) {
      const part = db.jobs.find((j) => j.id === jobId)?.parts.find((p) => p.equipmentId === unitId);
      if (part) part.warrantyYears = input.years;
    } else if (!input.years) unit.warranty = null;
    else {
      if (!db.customers.some((c) => c.id === input.customerId)) throw new UserError("Choose the customer who has this unit.");
      if (input.start > today()) throw new UserError("The warranty can't start in the future.");
      unit.warranty = input;
    }
    return unitName(unit);
  });
