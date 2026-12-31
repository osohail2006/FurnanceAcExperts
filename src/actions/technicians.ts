"use server";
import { run } from "@/server/action";
import { createTechnician, setTechnicianActive, setTechnicianPhone } from "@/server/data/technicians";
import { UserError } from "@/server/errors";
import { text } from "@/server/form";
import { SERVICE_TYPES, type FormState } from "@/types";

export async function addTechnician(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", "Couldn't add the technician", async () => {
    const services = SERVICE_TYPES.filter((s) => fd.getAll("services").includes(s));
    if (!services.length) throw new UserError("No services are ticked.", "Tick at least one service this technician does.");
    const name = text(fd, "name", "Name");
    await createTechnician({ name, phone: text(fd, "phone", "Phone", { required: false, max: 40 }), services });
    return { toast: "Technician added", detail: name };
  });
}
export async function saveTechnicianPhone(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", "Couldn't save the phone number", async () => {
    const phone = text(fd, "phone", "Phone", { required: false, max: 40 });
    const name = await setTechnicianPhone(text(fd, "id", "Technician"), phone);
    return { toast: "Phone number saved", detail: phone ? `${name} · ${phone}` : `${name} has no number now` };
  });
}
export async function toggleTechnician(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", "Couldn't change the technician", async () => {
    const active = fd.get("active") === "yes";
    await setTechnicianActive(text(fd, "id", "Technician"), active);
    return { toast: active ? "Technician is active again" : "Technician set as inactive", detail: active ? "They can be booked again" : "They won't be offered for new bookings" };
  });
}
