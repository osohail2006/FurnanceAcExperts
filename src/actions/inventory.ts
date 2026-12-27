"use server";
import { unitName } from "@/lib/equipment";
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
  const id = String(fd.get("id") ?? "");
  return run("manage", id ? "Couldn't save the unit" : "Couldn't add the units", async () => {
    const input = readUnit(fd);
    const needOne = () => new UserError("A unit needs a model # or a serial #.", "Fill in at least one of them and save again.");
    if (id) {
      const serial = text(fd, "serial", "Serial #", { required: false, max: 120 });
      if (!input.model && !serial) throw needOne();
      await updateUnit(id, { ...input, serial });
      return { toast: "Unit saved", detail: unitName({ id, model: input.model, serial }), to: `/inventory/${id}`, log: { kind: "unit", text: `updated ${unitName({ id, model: input.model, serial })}`, href: `/inventory/${id}` } };
    }
    // A new entry may list several serial numbers, one per line: one unit each.
    const serials = text(fd, "serials", "Serial #", { required: false, max: 30_000 }).split(/[\r\n,]+/).map((s) => s.trim()).filter(Boolean);
    const long = serials.find((s) => s.length > 120);
    if (long) throw new UserError(`The serial # starting "${long.slice(0, 20)}…" is too long.`, "Serial numbers can be 120 characters at most. Put each one on its own line.");
    if (!input.model && !serials.length) throw needOne();
    const added = await createUnits(input, serials);
    const what = input.model || "Units";
    return added > 1
      ? { toast: `${plural(added, "unit")} added`, detail: what, notice: `Added ${plural(added, "unit")}.`, log: { kind: "unit", text: `added ${plural(added, "unit")} of ${what} to the inventory`, href: "/inventory" } }
      : { toast: "Unit added", detail: unitName({ id: "", model: input.model, serial: serials[0] ?? "" }), to: "/inventory", log: { kind: "unit", text: `added ${unitName({ id: "a unit", model: input.model, serial: serials[0] ?? "" })} to the inventory`, href: "/inventory" } };
  });
}

export async function removeUnit(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", "Couldn't delete the unit", async () => {
    const { name, undo } = await deleteUnit(text(fd, "id", "Unit"));
    return { toast: "Unit deleted", detail: name, undo, to: "/inventory", log: { kind: "unit", text: `deleted ${name} from the inventory` } };
  });
}

export async function importUnitRows(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", "Couldn't import the units", async () => {
    const { rows, problems } = parseUnits(await readImport(fd));
    const { added, duplicates } = await importUnits(rows);
    return {
      toast: added ? `Imported ${plural(added, "unit")}` : "No new units to import",
      detail: [duplicates && `${plural(duplicates, "serial")} already on file skipped`, problems.length && `${plural(problems.length, "value")} left blank (see the report)`].filter(Boolean).join(" · ") || undefined,
      notice: importReport(added, duplicates, "unit", problems),
      log: added ? { kind: "unit", text: `imported ${plural(added, "unit")} into the inventory`, href: "/inventory" } : undefined,
    };
  });
}
