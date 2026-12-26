import "server-only";
import { headerKey, parseLooseDate, parseMoney, parseTable } from "@/lib/csv";
import { plural } from "@/lib/format";
import type { CustomerInput } from "@/server/data/customers";
import type { UnitInput } from "@/server/data/equipment";
import { UserError } from "@/server/errors";

/**
 * Turns the client's old sheets into records. Columns are found by their heading (spelling, case, spaces and "#"
 * don't matter). If the first row isn't a heading row, the client's column order is used.
 */
type Spec<K extends string> = { key: K; label: string; aliases: string[] }[];

const CUSTOMER_COLUMNS: Spec<"name" | "saleDate" | "installationDate" | "description" | "leadSource" | "phone" | "address" | "email"> = [
  { key: "name", label: "Name", aliases: ["name", "customername", "customer", "fullname"] },
  { key: "saleDate", label: "Sale date", aliases: ["saledate", "dateofsale", "sold", "solddate"] },
  { key: "installationDate", label: "Installation date", aliases: ["installationdate", "installdate", "installed", "installeddate"] },
  { key: "description", label: "Description", aliases: ["description", "desc", "details"] },
  { key: "leadSource", label: "Lead Source", aliases: ["leadsource", "lead", "source", "referral"] },
  { key: "phone", label: "Ph", aliases: ["ph", "phone", "phoneno", "phonenumber", "tel", "telephone", "cell", "mobile", "contact"] },
  { key: "address", label: "Address", aliases: ["address", "adress", "customeraddress", "customeradress", "siteaddress"] },
  { key: "email", label: "Email ID", aliases: ["emailid", "email", "emailaddress", "mail"] },
];

const UNIT_COLUMNS: Spec<
  "date" | "invoiceNo" | "po" | "model" | "serial" | "customerAddress" | "date2" | "installationDate" | "notes" | "tradeInAllowance" | "coolCash" | "warrantyRegistration" | "buyPrice" | "sellPrice"
> = [
  { key: "date", label: "Date", aliases: ["date", "date1"] },
  { key: "invoiceNo", label: "Invoice No", aliases: ["invoiceno", "invoice", "invoicenumber", "inv", "invno"] },
  { key: "po", label: "PO", aliases: ["po", "pono", "ponumber", "purchaseorder"] },
  { key: "model", label: "MODEL #", aliases: ["model", "modelno", "modelnumber"] },
  { key: "serial", label: "SERIAL #", aliases: ["serial", "serialno", "serialnumber", "sn"] },
  { key: "customerAddress", label: "CUSTOMER ADRESS", aliases: ["customeradress", "customeraddress", "address", "adress"] },
  { key: "date2", label: "Date", aliases: ["date", "date2"] },
  { key: "installationDate", label: "Installation Date", aliases: ["installationdate", "installdate", "installed"] },
  { key: "notes", label: "Notes", aliases: ["notes", "note", "comments", "remarks"] },
  { key: "tradeInAllowance", label: "Trade in allowance", aliases: ["tradeinallowance", "tradein", "tradeinallow"] },
  { key: "coolCash", label: "Cool Cash", aliases: ["coolcash"] },
  { key: "warrantyRegistration", label: "Warranty registration", aliases: ["warrantyregistration", "warranty", "warrantyreg", "warrantyregistered"] },
  // Not in the client's sheet; read if present.
  { key: "buyPrice", label: "Cost", aliases: ["cost", "buyprice", "costprice"] },
  { key: "sellPrice", label: "Sell price", aliases: ["sellprice", "price", "saleprice"] },
];

export const customerColumns = CUSTOMER_COLUMNS.map((c) => c.label);
export const unitColumns = UNIT_COLUMNS.slice(0, 12).map((c) => c.label);

const MAX_ROWS = 5000;

/** Works out which column holds which field. Repeated headings (the two "Date" columns) are taken in order. */
function mapColumns<K extends string>(spec: Spec<K>, rows: string[][]) {
  const header = rows[0].map(headerKey);
  const used = new Set<number>();
  const found = new Map<K, number>();
  for (const col of spec) {
    const i = header.findIndex((h, n) => !used.has(n) && col.aliases.includes(h));
    if (i >= 0) { found.set(col.key, i); used.add(i); }
  }
  if (found.size >= 2) return { columns: found, body: rows.slice(1), firstRow: 2 };
  // No heading row: the client's column order.
  return { columns: new Map(spec.map((c, i) => [c.key, i] as [K, number])), body: rows, firstRow: 1 };
}

type Parsed<T> = { rows: T[]; problems: string[] };

/** The message shown after an import. */
export function importReport(added: number, duplicates: number, word: string, problems: string[]) {
  return [
    `Imported ${plural(added, word)}.`,
    duplicates ? `${plural(duplicates, "row")} already on file, so skipped.` : "",
    ...problems.slice(0, 20),
    problems.length > 20 ? `…and ${problems.length - 20} more notes.` : "",
  ].filter(Boolean).join("\n");
}

function prepare(text: string) {
  if (!text.trim()) throw new UserError("Choose a CSV file or paste the rows from Excel.");
  const rows = parseTable(text);
  if (!rows.length) throw new UserError("No rows were found.");
  if (rows.length > MAX_ROWS + 1) throw new UserError(`Import at most ${MAX_ROWS} rows at a time.`);
  return rows;
}
function reader<K extends string>(columns: Map<K, number>, row: string[], rowNo: number, problems: string[]) {
  const cell = (k: K) => (columns.has(k) ? (row[columns.get(k)!] ?? "").trim() : "");
  const text = (k: K, max = 500) => cell(k).slice(0, max);
  const date = (k: K, label: string) => {
    const v = parseLooseDate(cell(k));
    if (v === undefined) problems.push(`Row ${rowNo}: ${label} "${cell(k)}" is not a date, so it was left blank.`);
    return v ?? null;
  };
  const amount = (k: K, label: string) => {
    const v = parseMoney(cell(k));
    if (v === undefined) problems.push(`Row ${rowNo}: ${label} "${cell(k)}" is not an amount, so it was left blank.`);
    return v ?? null;
  };
  return { cell, text, date, amount };
}

export function parseCustomers(input: string): Parsed<CustomerInput> {
  const { columns, body, firstRow } = mapColumns(CUSTOMER_COLUMNS, prepare(input));
  const problems: string[] = [];
  const rows: CustomerInput[] = [];
  body.forEach((row, i) => {
    const r = reader(columns, row, i + firstRow, problems);
    const name = r.text("name", 200);
    if (!name) { problems.push(`Row ${i + firstRow}: no name, so the row was skipped.`); return; }
    rows.push({
      name, saleDate: r.date("saleDate", "Sale date"), installationDate: r.date("installationDate", "Installation date"),
      description: r.text("description", 2000), leadSource: r.text("leadSource", 100), phone: r.text("phone", 40), address: r.text("address", 300), email: r.text("email", 200),
    });
  });
  return { rows, problems };
}

export function parseUnits(input: string): Parsed<UnitInput> {
  const { columns, body, firstRow } = mapColumns(UNIT_COLUMNS, prepare(input));
  const problems: string[] = [];
  const rows: UnitInput[] = [];
  body.forEach((row, i) => {
    const r = reader(columns, row, i + firstRow, problems);
    const model = r.text("model", 120), serial = r.text("serial", 120);
    if (!model && !serial) { problems.push(`Row ${i + firstRow}: no model # or serial #, so the row was skipped.`); return; }
    rows.push({
      date: r.date("date", "Date"), invoiceNo: r.text("invoiceNo", 120), po: r.text("po", 120), model, serial,
      customerAddress: r.text("customerAddress", 300), date2: r.date("date2", "Date (2)"), installationDate: r.date("installationDate", "Installation date"),
      notes: r.text("notes", 2000), tradeInAllowance: r.amount("tradeInAllowance", "Trade in allowance"), coolCash: r.amount("coolCash", "Cool Cash"),
      warrantyRegistration: r.text("warrantyRegistration", 200), buyPrice: r.amount("buyPrice", "Cost"), sellPrice: r.amount("sellPrice", "Sell price"),
    });
  });
  return { rows, problems };
}
