import "server-only";
import { nextId, read, transaction } from "@/server/store";
import type { Activity } from "@/types";

const KEEP = 500;

/** Adds a line to the activity feed. */
export const logActivity = (entry: Omit<Activity, "id" | "at">) =>
  transaction((db) => {
    db.activity.unshift({ ...entry, id: nextId(db, "ACT"), at: new Date().toISOString() });
    if (db.activity.length > KEEP) db.activity.length = KEEP;
  });

/** Newest first. Money lines (payments, invoices, expenses) only for people who may see money. */
export async function listActivity(limit: number, withMoney: boolean) {
  const { activity } = await read();
  return activity.filter((a) => withMoney || a.kind !== "money").slice(0, limit);
}
