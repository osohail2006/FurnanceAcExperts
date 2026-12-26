import "server-only";
import { formatTime } from "@/lib/dates";
import { findClash, holdsSlot } from "@/lib/schedule";
import { UserError } from "@/server/errors";
import { nextId, read, transaction, type Db } from "@/server/store";
import type { Appointment, Job, JobPart, JobStatus } from "@/types";

export const listJobs = async () => (await read()).jobs;
export const getJob = async (id: string) => (await read()).jobs.find((j) => j.id === id) ?? null;

export type JobInput = Omit<Job, "id">;

function check(db: Db, input: JobInput, previous?: Job): JobInput {
  if (!db.customers.some((c) => c.id === input.customerId)) throw new UserError("Choose a customer.");
  const technician = db.technicians.find((t) => t.id === input.technicianId);
  if (!technician || (!technician.active && previous?.technicianId !== technician.id)) throw new UserError("Choose an active technician.");
  const merged = new Map<string, number>();
  for (const p of input.parts) merged.set(p.equipmentId, (merged.get(p.equipmentId) ?? 0) + p.quantity);
  const parts: JobPart[] = Array.from(merged, ([equipmentId, quantity]) => {
    const item = db.equipment.find((e) => e.id === equipmentId);
    if (!item) throw new UserError("Choose equipment from the stock list.");
    if (quantity > item.quantity) throw new UserError(`Only ${item.quantity} × ${item.name} in stock.`);
    return { equipmentId, quantity };
  });
  return { ...input, parts };
}
const assertNotInvoiced = (db: Db, id: string) => {
  const invoice = db.invoices.find((i) => i.jobId === id && !i.cancelled);
  if (invoice) throw new UserError(`This job is on invoice ${invoice.id}. Cancel that invoice first.`);
};
/** Keeps the linked appointment in step with the job: details, date and status. */
function syncAppointment(db: Db, job: Job) {
  const appointment = db.appointments.find((a) => a.jobId === job.id);
  if (!appointment) return;
  appointment.customerId = job.customerId;
  appointment.technicianId = job.technicianId;
  appointment.service = job.service;
  appointment.type = job.type;
  appointment.notes = job.notes;
  appointment.start = `${job.date}T${appointment.start.slice(11, 16)}`;
  if (job.status !== "Scheduled") appointment.status = job.status;
  else if (appointment.status !== "Pending" && appointment.status !== "Confirmed") appointment.status = "Confirmed";
}
/** The linked appointment keeps its booked time; reject a job change that would double-book the technician. */
function checkLinkedSlot(db: Db, input: JobInput, appointment: Appointment | undefined) {
  if (!appointment || input.status === "Completed" || input.status === "Cancelled") return;
  const start = `${input.date}T${appointment.start.slice(11, 16)}`;
  const clash = findClash(db.appointments.filter((a) => a.id !== appointment.id && holdsSlot(a)), input.technicianId, start, appointment.minutes);
  if (clash) throw new UserError(`The linked appointment ${appointment.id} would clash with ${clash.id} at ${formatTime(clash.start)}. Change the date or technician.`);
}

export const createJob = (input: JobInput, appointmentId: string | null) =>
  transaction((db) => {
    const appointment = appointmentId ? db.appointments.find((a) => a.id === appointmentId) : undefined;
    if (appointmentId && !appointment) throw new UserError("This appointment no longer exists.");
    if (appointment?.jobId) throw new UserError(`Appointment ${appointment.id} already has job ${appointment.jobId}.`);
    if (appointment?.status === "Cancelled") throw new UserError("This appointment is cancelled, so it can't be turned into a job.");
    if (appointment && (input.customerId !== appointment.customerId || input.technicianId !== appointment.technicianId))
      throw new UserError("The customer and technician must match the appointment.");
    const checked = check(db, input);
    checkLinkedSlot(db, checked, appointment);
    const job: Job = { id: nextId(db, "J"), ...checked };
    db.jobs.push(job);
    if (appointment) appointment.jobId = job.id;
    syncAppointment(db, job);
    return job;
  });
export const updateJob = (id: string, input: JobInput) =>
  transaction((db) => {
    const job = db.jobs.find((j) => j.id === id);
    if (!job) throw new UserError("This job no longer exists.");
    assertNotInvoiced(db, id);
    check(db, input, job);
    checkLinkedSlot(db, input, db.appointments.find((a) => a.jobId === id));
    Object.assign(job, input);
    syncAppointment(db, job);
  });
export const setJobStatus = (id: string, status: JobStatus) =>
  transaction((db) => {
    const job = db.jobs.find((j) => j.id === id);
    if (!job) throw new UserError("This job no longer exists.");
    if (job.status === status) return;
    assertNotInvoiced(db, id);
    job.status = status;
    syncAppointment(db, job);
  });
