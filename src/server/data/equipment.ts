import "server-only";
import { inStock, unitName } from "@/lib/equipment";
import { toTrash } from "@/server/data/trash";
import { UserError } from "@/server/errors";
import { nextId, read, transaction, type Db } from "@/server/store";
import type { Equipment } from "@/types";

export const listEquipment = async () => (await read()).equipment;
export const getEquipment = async (id: string) => (await read()).equipment.find((e) => e.id === id) ?? null;

/** What the app itself manages on a unit; everything else comes from the form. */
export type UnitInput = Omit<Equipment, "id" | "soldOnInvoice" | "warranty">;

const serialKey = (s: string) => s.trim().toLowerCase();
function assertSerialsFree(db: Db, serials: string[], exceptId?: string) {
  const taken = new Set(db.equipment.filter((e) => e.id !== exceptId && e.serial.trim()).map((e) => serialKey(e.serial)));
  const seen = new Set<string>();
  for (const s of serials.filter((x) => x.trim())) {
    if (taken.has(serialKey(s))) throw new UserError(`Serial # ${s} is already in the inventory.`);
    if (seen.has(serialKey(s))) throw new UserError(`Serial # ${s} is entered twice.`);
    seen.add(serialKey(s));
  }
}
function find(db: Db, id: string) {
  const item = db.equipment.find((e) => e.id === id);
  if (!item) throw new UserError("This unit no longer exists.");
  return item;
}
/** The open (not cancelled, not invoiced) job a unit is noted on, if any. */
export function jobHolding(db: Db, unitId: string, exceptJobId?: string) {
  const invoiced = new Set(db.invoices.filter((i) => !i.cancelled).map((i) => i.jobId));
  return db.jobs.find((j) => j.id !== exceptJobId && j.status !== "Cancelled" && !invoiced.has(j.id) && j.parts.some((p) => p.equipmentId === unitId));
}

/** Adds one unit per serial number, all sharing the other details (for example one PO with several units). */
export const createUnits = (input: Omit<UnitInput, "serial">, serials: string[]) =>
  transaction((db) => {
    const list = serials.length ? serials : [""];
    if (list.length > 200) throw new UserError("Add at most 200 units at a time.");
    assertSerialsFree(db, list);
    for (const serial of list) db.equipment.push({ ...input, id: nextId(db, "E", 3), serial, soldOnInvoice: null, warranty: null });
    return list.length;
  });

export const updateUnit = (id: string, input: UnitInput) =>
  transaction((db) => {
    const item = find(db, id);
    assertSerialsFree(db, [input.serial], id);
    const holder = jobHolding(db, id);
    if (holder && !inStock({ ...item, ...input })) throw new UserError(`${unitName(item)} is noted on job ${holder.id}, so it must stay in stock. Remove it from that job first.`);
    Object.assign(item, input);
  });

export const deleteUnit = (id: string) =>
  transaction((db) => {
    const item = find(db, id);
    if (item.soldOnInvoice) throw new UserError(`This unit is on invoice ${item.soldOnInvoice}, so it can't be deleted.`, `Cancel invoice ${item.soldOnInvoice} first if the sale didn't happen.`);
    const holder = jobHolding(db, id);
    if (holder) throw new UserError(`This unit is noted on job ${holder.id}.`, `Open job ${holder.id}, remove the unit from it, then delete the unit.`);
    if (item.warranty) throw new UserError("This unit is under a warranty.", "Take the warranty off on its Yearly maintenance page first.");
    db.equipment = db.equipment.filter((e) => e.id !== id);
    return { name: unitName(item), undo: toTrash(db, { kind: "unit", record: item }) };
  });

/** Adds imported rows in one step. A row whose serial number is already in the inventory is skipped. */
export const importUnits = (rows: UnitInput[]) =>
  transaction((db) => {
    const seen = new Set(db.equipment.filter((e) => e.serial.trim()).map((e) => serialKey(e.serial)));
    let added = 0;
    for (const row of rows) {
      const key = serialKey(row.serial);
      if (key && seen.has(key)) continue;
      if (key) seen.add(key);
      db.equipment.push({ ...row, id: nextId(db, "E", 3), soldOnInvoice: null, warranty: null });
      added++;
    }
    return { added, duplicates: rows.length - added };
  });
