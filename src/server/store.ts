import "server-only";
import { copyFile, mkdir, readFile, rename, writeFile } from "fs/promises";
import os from "os";
import path from "path";
import { Pool } from "pg";
import { demoData, startingData } from "@/data/seed";
import type { Activity, Appointment, Customer, Equipment, Expense, Invoice, Job, Lead, PhoneData, QuickBooksConnection, ServiceVisit, Settings, Technician, TrashItem, User } from "@/types";

/**
 * All data lives in one document with the shape below. Only files in src/server/data/ may import this.
 *
 * - DATABASE_URL set (any Postgres: Neon, Supabase, Vercel Postgres...): the document is one row of the
 *   `app_data` table. Every change runs in a real database transaction that locks the row, so changes from
 *   several servers at once can't overwrite each other. It starts empty with the admin from ADMIN_USERNAME / ADMIN_PASSWORD.
 * - Otherwise: .data/db.json on this computer, filled with demo data. For development and demos only.
 *
 * Splitting the document into one table per array is the next step once there are thousands of records;
 * only the function bodies in src/server/data/ would change.
 */
export type Db = {
  version: number;
  users: User[];
  leads: Lead[];
  customers: Customer[];
  technicians: Technician[];
  equipment: Equipment[];
  jobs: Job[];
  /** Yearly services recorded by hand; the rest come from jobs. */
  services: ServiceVisit[];
  invoices: Invoice[];
  appointments: Appointment[];
  /** No page shows these for now; kept so nothing recorded is lost. */
  expenses: Expense[];
  /** Failed logins per user, for the login attempt limit. */
  loginAttempts: Record<string, { failures: number; lockedUntil: number }>;
  counters: Record<string, number>;
  /** Recently deleted records, for Undo (kept 10 minutes). */
  trash: TrashItem[];
  /** Newest first, at most 500: the overview's activity feed. */
  activity: Activity[];
  settings: Settings;
  /** Calls from the phone system and the state of that connection. */
  phone: PhoneData;
  /** Null = not connected. */
  quickbooks: QuickBooksConnection | null;
};
/** Bump when the shape of Db changes. Demo files with an older version are rebuilt from the demo data. */
export const DB_VERSION = 5;

const DATABASE_URL = process.env.DATABASE_URL;
/** True when using the local demo file instead of a database. */
export const usingDemoData = !DATABASE_URL;

// On globalThis so hot reloads in development share one copy.
const g = globalThis as typeof globalThis & {
  __db?: Promise<Db>;
  __queue?: Promise<unknown>;
  __pool?: Pool;
  __ready?: Promise<void>;
  __snapshot?: { db: Db; at: number };
};

/* ---------- Postgres ---------- */

/** A read may reuse data this many milliseconds old. Writes on this server update it at once. */
const FRESH_MS = 1500;

function pool() {
  g.__pool ??= new Pool({ connectionString: DATABASE_URL, max: 3, idleTimeoutMillis: 10_000 });
  return g.__pool;
}
function ready() {
  g.__ready ??= (async () => {
    await pool().query("create table if not exists app_data (id int primary key, data jsonb not null, updated_at timestamptz not null default now())");
    const { rowCount } = await pool().query("select 1 from app_data where id = 1");
    if (!rowCount) await pool().query("insert into app_data (id, data) values (1, $1) on conflict (id) do nothing", [JSON.stringify(startingData())]);
  })().catch((e) => {
    g.__ready = undefined;
    throw e;
  });
  return g.__ready;
}
async function readDatabase(): Promise<Db> {
  const s = g.__snapshot;
  if (s && Date.now() - s.at < FRESH_MS) return s.db;
  await ready();
  const { rows } = await pool().query("select data from app_data where id = 1");
  const db = upgrade(rows[0].data);
  g.__snapshot = { db, at: Date.now() };
  return db;
}
async function changeDatabase<T>(change: (db: Db) => T): Promise<T> {
  await ready();
  const client = await pool().connect();
  try {
    await client.query("begin");
    const { rows } = await client.query("select data from app_data where id = 1 for update");
    const draft = upgrade(rows[0].data);
    const result = change(draft);
    await client.query("update app_data set data = $1, updated_at = now() where id = 1", [JSON.stringify(draft)]);
    await client.query("commit");
    g.__snapshot = { db: draft, at: Date.now() };
    return result;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/* ---------- Local demo file ---------- */

const FILE = path.join(process.env.VERCEL ? os.tmpdir() : process.cwd(), ".data", "db.json");

let warned = false;
function checkFileAllowed() {
  // On Vercel the file sits in a temporary folder that each server instance has its own copy of and loses on restart:
  // fine for showing the demo, not for real data. Set DATABASE_URL before real data is entered.
  if (process.env.VERCEL && !warned) {
    warned = true;
    console.warn("[store] DATABASE_URL is not set: running on demo data in a temporary folder. Changes are not kept.");
  }
}
async function saveFile(db: Db) {
  const json = JSON.stringify(db);
  await mkdir(path.dirname(FILE), { recursive: true });
  try {
    await writeFile(`${FILE}.tmp`, json);
    await rename(`${FILE}.tmp`, FILE);
  } catch {
    await writeFile(FILE, json);
  }
}
async function loadFile(): Promise<Db> {
  checkFileAllowed();
  let text: string;
  try {
    text = await readFile(FILE, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    const db = demoData();
    await saveFile(db);
    return db;
  }
  const db = JSON.parse(text) as Db;
  if (db.version !== DB_VERSION) {
    console.warn(`[store] ${FILE} is from an older version of the app; replacing it with fresh demo data (the old one is kept as db-v${db.version}.json).`);
    await copyFile(FILE, path.join(path.dirname(FILE), `db-v${db.version}.json`)).catch(() => {});
    const fresh = demoData();
    await saveFile(fresh);
    return fresh;
  }
  return upgrade(db);
}
function readFileDb(): Promise<Db> {
  g.__db ??= loadFile().catch((e) => {
    g.__db = undefined;
    throw e;
  });
  return g.__db;
}
function changeFile<T>(change: (db: Db) => T): Promise<T> {
  const run = async () => {
    const draft = structuredClone(await readFileDb());
    const result = change(draft);
    await saveFile(draft);
    g.__db = Promise.resolve(draft);
    return result;
  };
  const next = (g.__queue ?? Promise.resolve()).then(run, run);
  g.__queue = next.catch(() => {});
  return next;
}

/* ---------- Shared ---------- */

/** Fills in fields added after a document was first created. */
function upgrade(db: Db): Db {
  db.loginAttempts ??= {};
  db.trash ??= [];
  db.activity ??= [];
  db.settings ??= { monthlyGoal: 30000 };
  db.leads ??= [];
  db.services ??= [];
  db.phone ??= { calls: [], live: [], ignored: [], lastSyncAt: null, lastError: null, webhook: null };
  db.quickbooks ??= null;
  for (const i of db.invoices) i.quickbooks ??= null;
  for (const u of db.users) u.sessionVersion ??= 0;
  for (const e of db.equipment) e.warranty ??= null;
  for (const a of db.appointments) a.leadId ??= null;
  for (const j of db.jobs) {
    j.serviced ??= [];
    for (const p of j.parts) p.warrantyYears ??= 0;
  }
  return db;
}

/** Read-only view of the data. Never modify what this returns; use transaction(). */
export const read = (): Promise<Db> => (DATABASE_URL ? readDatabase() : readFileDb());

/** Runs `change` on a copy and saves it as one step. If `change` throws, nothing is saved. */
export const transaction = <T>(change: (db: Db) => T): Promise<T> => (DATABASE_URL ? changeDatabase(change) : changeFile(change));

export function nextId(db: Db, prefix: string, digits = 0) {
  db.counters[prefix] = (db.counters[prefix] ?? 0) + 1;
  return `${prefix}-${String(db.counters[prefix]).padStart(digits, "0")}`;
}
