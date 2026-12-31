import "server-only";
import { formatTime } from "@/lib/dates";
import { findClash, holdsSlot } from "@/lib/schedule";
import { UserError } from "@/server/errors";
import { nextId, read, transaction, type Db } from "@/server/store";
import type { Appointment } from "@/types";

export const listAppointments = async () => (await read()).appointments;
export const getAppointment = async (id: string) => (await read()).appointments.find((a) => a.id === id) ?? null;

export type AppointmentInput = Omit<Appointment, "id" | "jobId">;

function check(db: Db, input: Omit<AppointmentInput, "leadId">, previous?: Appointment) {
  if (!db.customers.some((c) => c.id === input.customerId)) throw new UserError("Choose a customer.");
  const technician = db.technicians.find((t) => t.id === input.technicianId);
  if (!technician || (!technician.active && previous?.technicianId !== technician.id)) throw new UserError("Choose an active technician.");
  if (input.status === "Cancelled" || input.status === "Completed") return;
  const clash = findClash(db.appointments.filter(holdsSlot), input.technicianId, input.start, input.minutes, previous?.id);
  if (clash) throw new UserError(`${technician.name} is already booked at ${formatTime(clash.start)} for ${clash.minutes} minutes (${clash.id}).`);
}

export const createAppointment = (input: AppointmentInput) =>
  transaction((db) => {
    check(db, input);
    const appointment: Appointment = { id: nextId(db, "A"), ...input, jobId: null };
    db.appointments.push(appointment);
    // A visit booked from a call: keep the call open and follow it up on the day of the visit.
    const lead = db.leads.find((l) => l.id === input.leadId && l.status !== "Landed");
    if (lead) Object.assign(lead, { status: "Follow up", followUpOn: input.start.slice(0, 10), customerId: input.customerId, lostReason: null, closedOn: null });
    return appointment;
  });
export const updateAppointment = (id: string, input: Omit<AppointmentInput, "leadId">) =>
  transaction((db) => {
    const appointment = db.appointments.find((a) => a.id === id);
    if (!appointment) throw new UserError("This appointment no longer exists.");
    if (appointment.jobId) throw new UserError(`This appointment is linked to job ${appointment.jobId}. Change it from the job.`);
    check(db, input, appointment);
    Object.assign(appointment, input);
  });
