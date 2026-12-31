"use server";
import { formatDateTime } from "@/lib/dates";
import { run } from "@/server/action";
import { createAppointment, updateAppointment } from "@/server/data/appointments";
import { dateTime, number, oneOf, text } from "@/server/form";
import { APPOINTMENT_STATUSES, SERVICE_TYPES, type FormState } from "@/types";

export async function saveAppointment(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  return run("records", id ? "Couldn't save the appointment" : "Couldn't book the appointment", async () => {
    const input = {
      customerId: text(fd, "customerId", "Customer"),
      technicianId: text(fd, "technicianId", "Technician"),
      service: text(fd, "service", "Service", { required: false }),
      type: oneOf(fd, "type", "Service type", SERVICE_TYPES),
      start: dateTime(fd, "date", "time", "Start"),
      minutes: number(fd, "minutes", "Duration", { min: 15, max: 720, integer: true }),
      status: oneOf(fd, "status", "Status", APPOINTMENT_STATUSES),
      notes: text(fd, "notes", "Notes", { required: false, max: 2000 }),
    };
    if (!input.service) input.service = input.type;
    let appointmentId = id;
    if (id) await updateAppointment(id, input);
    else appointmentId = (await createAppointment({ ...input, leadId: text(fd, "leadId", "Call", { required: false }) || null })).id;
    return {
      toast: id ? "Appointment saved" : "Appointment booked", detail: `${input.service} · ${formatDateTime(input.start)}`, to: `/appointments?week=${input.start.slice(0, 10)}`,
      link: input.status === "Cancelled" ? undefined : { label: "Send to the technician on WhatsApp →", href: `/appointments/${appointmentId}/edit` },
      log: { kind: "appointment", text: `${id ? "changed the appointment for" : "booked"} ${input.service} on ${formatDateTime(input.start)}`, href: `/appointments?week=${input.start.slice(0, 10)}` },
    };
  });
}
