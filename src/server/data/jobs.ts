import "server-only";
import { formatTime } from "@/lib/dates";
import { inStock, unitName } from "@/lib/equipment";
import { findClash, holdsSlot } from "@/lib/schedule";
import { jobHolding } from "@/server/data/equipment";
import { landLead } from "@/server/data/leads";
import { warrantiesOf } from "@/server/data/warranties";
import { UserError } from "@/server/errors";
import { nextId, read, transaction, type Db } from "@/server/store";
import type { Appointment, Job, JobStatus } from "@/types";

export const listJobs = async () => (await read()).jobs;
export const getJob = async (id: string) => (await read()).jobs.find((j) => j.id === id) ?? null;

export type JobInput = Omit<Job, "id">;

/** Checks the job and returns it with the equipment list cleaned up (each unit once), and only units this customer has under warranty as serviced. */
function check(db: Db, input: JobInput, previous?: Job): JobInput {
  if (!db.customers.some((c) => c.id === input.customerId)) throw new UserError("Choose a customer.");
  const technician = db.technicians.find((t) => t.id === input.technicianId);
  if (!technician || (!technician.active && previous?.technicianId !== technician.id)) throw new UserError("Choose an active technician.");
  const ids = Array.from(new Set(input.parts.map((p) => p.equipmentId).filter(Boolean)));
  if (input.status !== "Cancelled") {
    for (const id of ids) {
      const unit = db.equipment.find((e) => e.id === id);
      if (!unit) throw new UserError("Choose equipment from the inventory.");
      if (!inStock(unit)) throw new UserError(`${unitName(unit)} is no longer in stock.`);
      const holder = jobHolding(db, id, previous?.id);
      if (holder) throw new UserError(`${unitName(unit)} is already noted on job ${holder.id}.`);
    }
  }
  const parts = ids.map((equipmentId) => ({ equipmentId, warrantyYears: input.parts.find((p) => p.equipmentId === equipmentId)!.warrantyYears }));
  const covered = input.type === "Maintenance" && input.serviced.length ? warrantiesOf(db) : null;
  const serviced = covered ? Array.from(new Set(input.serviced)).filter((id) => covered.get(id)?.customerId === input.customerId) : [];
  return { ...input, parts, serviced };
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

export const createJob = (input: JobInput, appointmentId: string | null, leadId: string | null = null) =>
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
    const landed = leadId ?? appointment?.leadId;
    if (landed && db.leads.some((l) => l.id === landed)) landLead(db, landed, job);
    syncAppointment(db, job);
    return job;
  });
export const updateJob = (id: string, input: JobInput) =>
  transaction((db) => {
    const job = db.jobs.find((j) => j.id === id);
    if (!job) throw new UserError("This job no longer exists.");
    assertNotInvoiced(db, id);
    const checked = check(db, input, job);
    checkLinkedSlot(db, checked, db.appointments.find((a) => a.jobId === id));
    Object.assign(job, checked);
    syncAppointment(db, job);
  });
export const setJobStatus = (id: string, status: JobStatus) =>
  transaction((db) => {
    const job = db.jobs.find((j) => j.id === id);
    if (!job) throw new UserError("This job no longer exists.", "Refresh the page to see the current jobs.");
    const previous = job.status;
    if (previous === status) return previous;
    assertNotInvoiced(db, id);
    // Re-opening a cancelled job: its units may have been used elsewhere meanwhile.
    const checked = check(db, { ...job, status }, job);
    checkLinkedSlot(db, checked, db.appointments.find((a) => a.jobId === id));
    Object.assign(job, checked);
    syncAppointment(db, job);
    return previous;
  });
