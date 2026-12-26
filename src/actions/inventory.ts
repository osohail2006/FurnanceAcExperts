"use server";
import { plural } from "@/lib/format";
import { run } from "@/server/action";
import { createUnits, deleteUnit, importUnits, updateUnit, type UnitInput } from "@/server/data/equipment";
import { optionalDate, optionalNumber, readImport, text } from "@/server/form";
import { importReport, parseUnits } from "@/server/import";
import { UserError } from "@/server/errors";
import type { FormState } from "@/types";

function readUnit(fd: FormData): Omit<UnitInput, "serial"> {
  const money = (name: string, label: string) => optionalNumber(fd, name, label);
  return {
    date: optionalDate(fd, "date", "Date"),
    invoiceNo: text(fd, "invoiceNo", "Invoice No", { required: false, max: 120 }),
    po: text(fd, "po", "PO", { required: false, max: 120 }),
    model: text(fd, "model", "Model #", { required: false, max: 120 }),
    customerAddress: text(fd, "customerAddress", "Customer address", { required: false, max: 300 }),
    date2: optionalDate(fd, "date2", "Date (2)"),
    installationDate: optionalDate(fd, "installationDate", "Installation date"),
    notes: text(fd, "notes", "Notes", { required: false, max: 2000 }),
    tradeInAllowance: money("tradeInAllowance", "Trade in allowance"),
    coolCash: money("coolCash", "Cool Cash"),
    warrantyRegistration: text(fd, "warrantyRegistration", "Warranty registration", { required: false }),
    buyPrice: optionalNumber(fd, "buyPrice", "Cost"),
    sellPrice: optionalNumber(fd, "sellPrice", "Sell price"),
  };
}

export async function saveUnit(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", async () => {
    const id = text(fd, "id", "ID", { required: false });
    const input = readUnit(fd);
    if (id) {
      const serial = text(fd, "serial", "Serial #", { required: false, max: 120 });
      if (!input.model && !serial) throw new UserError("Enter a model # or a serial #.");
      await updateUnit(id, { ...input, serial });
      return `/inventory/${id}`;
    }
    // A new entry may list several serial numbers, one per line: one unit each.
    const serials = text(fd, "serials", "Serial #", { required: false, max: 30_000 }).split(/[\r\n,]+/).map((s) => s.trim()).filter(Boolean);
    if (serials.some((s) => s.length > 120)) throw new UserError("A serial # is too long (120 characters at most).");
    if (!input.model && !serials.length) throw new UserError("Enter a model # or a serial #.");
    const added = await createUnits(input, serials);
    return added > 1 ? { notice: `Added ${plural(added, "unit")}.` } : "/inventory";
  });
}

export async function removeUnit(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", async () => {
    await deleteUnit(text(fd, "id", "Unit"));
    return "/inventory";
  });
}

export async function importUnitRows(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", async () => {
    const { rows, problems } = parseUnits(await readImport(fd));
    const { added, duplicates } = await importUnits(rows);
    return { notice: importReport(added, duplicates, "unit", problems) };
  });
}
