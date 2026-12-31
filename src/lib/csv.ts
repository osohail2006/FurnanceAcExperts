// Reads the client's old spreadsheets: a CSV file, or rows copied straight from Excel (tab-separated).

/** Splits text into rows of trimmed cells. Handles quotes, commas and line breaks inside quotes. Empty rows are dropped. */
export function parseTable(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.slice(0, clean.search(/\r?\n|$/));
  const sep = firstLine.includes("\t") ? "\t" : firstLine.split(";").length > firstLine.split(",").length ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell.trim() === "") { quoted = true; cell = ""; }
    else if (ch === sep) { row.push(cell.trim()); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell.trim()); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  row.push(cell.trim());
  rows.push(row);
  return rows.filter((r) => r.some((c) => c !== ""));
}

/** "MODEL #" -> "model", "Email ID" -> "emailid". */
export const headerKey = (h: string) => h.toLowerCase().replace(/#/g, "").replace(/[^a-z0-9]/g, "");

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function build(y: number, m: number, d: number) {
  if (y < 100) y += y < 70 ? 2000 : 1900;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return undefined;
  return date.toISOString().slice(0, 10);
}

/**
 * Turns the date formats found in spreadsheets into "YYYY-MM-DD".
 * Blank gives null; something that isn't a date gives undefined.
 * Slashed dates are read month first (5/12/2024 = May 12), as Excel writes them in North America.
 */
export function parseLooseDate(raw: string): string | null | undefined {
  const s = raw.trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/);
  if (m) return build(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})(?:\s.*)?$/);
  if (m) return +m[1] > 12 ? build(+m[3], +m[2], +m[1]) : build(+m[3], +m[1], +m[2]);
  m = s.match(/^([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{2}|\d{4})$/i);
  if (m && MONTHS.includes(m[1].toLowerCase())) return build(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]);
  m = s.match(/^(\d{1,2})[\s-]([a-z]{3})[a-z]*\.?[\s-,]+(\d{2}|\d{4})$/i);
  if (m && MONTHS.includes(m[2].toLowerCase())) return build(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]);
  // Excel serial day number (days since 1899-12-30).
  if (/^\d{5}$/.test(s) && +s > 20000 && +s < 80000) return new Date(Date.UTC(1899, 11, 30) + +s * 86400000).toISOString().slice(0, 10);
  return undefined;
}

/** "$1,250.00" -> 1250. Blank gives null; something that isn't a number gives undefined. */
export function parseMoney(raw: string): number | null | undefined {
  const s = raw.trim();
  if (!s || s === "-" || s === "$-") return null;
  const negative = /^\(.*\)$/.test(s) || s.startsWith("-");
  const n = Number(s.replace(/[()$,\s-]/g, ""));
  if (!Number.isFinite(n)) return undefined;
  return Math.round((negative ? -n : n) * 100) / 100;
}

/** Rows as CSV text. Text that a spreadsheet would run as a formula gets a ' in front; phone numbers like +1 416... stay as they are. */
export const toCsv = (rows: (string | number | null | undefined)[][]) =>
  rows.map((row) => row.map((v) => {
    if (v === null || v === undefined) return "";
    if (typeof v === "number") return String(v);
    const s = /^[=@\t\r]/.test(v) || (/^[+-]/.test(v) && !/^[+-][\d\s().-]*$/.test(v)) ? `'${v}` : v;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",")).join("\r\n");
