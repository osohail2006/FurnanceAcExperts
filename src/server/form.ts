import { isDate, isDateTime } from "@/lib/dates";
import { round2 } from "@/lib/billing";
import { UserError } from "@/server/errors";

// Read and validate form values. Each throws a UserError naming the field.
export function text(fd: FormData, name: string, label: string, { required = true, max = 200 } = {}) {
  const value = String(fd.get(name) ?? "").trim();
  if (required && !value) throw new UserError(`${label} is required.`);
  if (value.length > max) throw new UserError(`${label} is too long (${max} characters at most).`);
  return value;
}
export function checkNumber(raw: unknown, label: string, { min = 0, max = 1_000_000, integer = false } = {}) {
  const value = typeof raw === "string" && !raw.trim() ? NaN : Number(raw);
  if (!Number.isFinite(value)) throw new UserError(`${label} must be a number.`);
  if (integer && !Number.isInteger(value)) throw new UserError(`${label} must be a whole number.`);
  if (value < min || value > max) throw new UserError(`${label} must be between ${min} and ${max.toLocaleString("en-US")}.`);
  return integer ? value : round2(value);
}
export const number = (fd: FormData, name: string, label: string, options?: Parameters<typeof checkNumber>[2]) =>
  checkNumber(String(fd.get(name) ?? ""), label, options);
/** Blank gives null. */
export function optionalNumber(fd: FormData, name: string, label: string, options?: Parameters<typeof checkNumber>[2]) {
  const raw = String(fd.get(name) ?? "").trim();
  return raw ? checkNumber(raw, label, options) : null;
}
export function date(fd: FormData, name: string, label: string) {
  const value = text(fd, name, label);
  if (!isDate(value)) throw new UserError(`${label} is not a valid date.`);
  return value;
}
/** Blank gives null. */
export function optionalDate(fd: FormData, name: string, label: string) {
  return String(fd.get(name) ?? "").trim() ? date(fd, name, label) : null;
}
export function dateTime(fd: FormData, day: string, time: string, label: string) {
  const value = `${text(fd, day, "Date")}T${text(fd, time, "Time").slice(0, 5)}`;
  if (!isDateTime(value)) throw new UserError(`${label} is not a valid date and time.`);
  return value;
}
export function oneOf<T extends string>(fd: FormData, name: string, label: string, options: readonly T[]): T {
  const value = String(fd.get(name) ?? "") as T;
  if (!options.includes(value)) throw new UserError(`Choose a valid ${label.toLowerCase()}.`);
  return value;
}
/** Line items are submitted as one JSON field. */
export function list(fd: FormData, name: string): Record<string, unknown>[] {
  try {
    const value = JSON.parse(String(fd.get(name) ?? "[]"));
    if (Array.isArray(value) && value.length <= 100 && value.every((v) => v && typeof v === "object")) return value;
  } catch {}
  throw new UserError("The line items could not be read. Please try again.");
}

const MAX_IMPORT_BYTES = 4 * 1024 * 1024;
/** The text of an uploaded CSV file (field "file") or of rows pasted from Excel (field "pasted"). */
export async function readImport(fd: FormData) {
  const file = fd.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_IMPORT_BYTES) throw new UserError("The file is too large (4 MB at most).");
    if (/\.xlsx?$/i.test(file.name)) throw new UserError("Excel files can't be read directly. In Excel use File › Save As › CSV, or copy the rows and paste them below.");
    return file.text();
  }
  return String(fd.get("pasted") ?? "");
}
