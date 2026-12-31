"use server";
import { formatDate } from "@/lib/dates";
import { plural } from "@/lib/format";
import { run } from "@/server/action";
import { recordService, removeService, setWarranty } from "@/server/data/warranties";
import { date, number, text } from "@/server/form";
import type { FormState } from "@/types";

export async function markServiced(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", "Couldn't record the service", async () => {
    const unitId = text(fd, "unitId", "Unit");
    const day = date(fd, "date", "Service date");
    const { id, unit, running } = await recordService(unitId, day, text(fd, "notes", "Notes", { required: false, max: 1000 }));
    return {
      toast: "Yearly service recorded", detail: `${unit} · ${formatDate(day)}${running ? "" : " · the warranty stays closed"}`, undo: `service:${id}`,
      log: { kind: "unit", text: `recorded the yearly service of ${unit}`, href: `/maintenance/${unitId}` },
    };
  });
}
export async function deleteService(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", "Couldn't remove the service", async () => {
    const { service, undo } = await removeService(text(fd, "id", "Service"));
    return { toast: "Yearly service removed", detail: formatDate(service.date), undo, log: { kind: "unit", text: `removed a yearly service dated ${formatDate(service.date)}`, href: `/maintenance/${service.equipmentId}` } };
  });
}
export async function saveWarranty(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", "Couldn't save the warranty", async () => {
    const unitId = text(fd, "unitId", "Unit");
    const years = number(fd, "years", "Warranty years", { max: 30, integer: true });
    const byHand = fd.get("byHand") === "yes" && years > 0;
    const unit = await setWarranty(unitId, { customerId: byHand ? text(fd, "customerId", "Customer") : "", start: byHand ? date(fd, "start", "Start date") : "", years });
    return {
      toast: years ? "Warranty saved" : "Warranty taken off", detail: years ? `${unit} · ${plural(years, "year")}` : unit,
      log: { kind: "unit", text: years ? `set a ${years}-year warranty on ${unit}` : `took the warranty off ${unit}`, href: `/maintenance/${unitId}` },
    };
  });
}
