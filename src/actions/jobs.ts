"use server";
import { run } from "@/server/action";
import { createJob, setJobStatus, updateJob } from "@/server/data/jobs";
import { checkNumber, date, list, number, oneOf, text } from "@/server/form";
import { JOB_STATUSES, SERVICE_TYPES, type FormState } from "@/types";

export async function saveJob(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  return run("records", id ? "Couldn't save the job" : "Couldn't create the job", async () => {
    const input = {
      customerId: text(fd, "customerId", "Customer"),
      technicianId: text(fd, "technicianId", "Technician"),
      service: text(fd, "service", "Service", { required: false }),
      type: oneOf(fd, "type", "Service type", SERVICE_TYPES),
      date: date(fd, "date", "Date"),
      status: oneOf(fd, "status", "Status", JOB_STATUSES),
      charge: number(fd, "charge", "Service charge"),
      parts: list(fd, "parts").map((p) => ({ equipmentId: String(p.equipmentId ?? ""), warrantyYears: checkNumber(p.warrantyYears, "Warranty years", { max: 30, integer: true }) })).filter((p) => p.equipmentId),
      serviced: fd.getAll("serviced").map(String).slice(0, 100),
      notes: text(fd, "notes", "Notes", { required: false, max: 2000 }),
    };
    // "Service provided" is an optional detail on the form; without it the service type names the job.
    if (!input.service) input.service = input.type;
    if (id) {
      await updateJob(id, input);
      return { toast: `Job ${id} saved`, detail: input.service, to: `/jobs/${id}`, log: { kind: "job", text: `updated job ${id}`, href: `/jobs/${id}` } };
    }
    const job = await createJob(input, text(fd, "appointmentId", "Appointment", { required: false }) || null, text(fd, "leadId", "Call", { required: false }) || null);
    return { toast: `Job ${job.id} created`, detail: `${input.service} · ${input.status}`, to: `/jobs/${job.id}`, log: { kind: "job", text: `created job ${job.id}: ${input.service}`, href: `/jobs/${job.id}` } };
  });
}
export async function changeJobStatus(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", "Couldn't change the job status", async () => {
    const id = text(fd, "id", "Job");
    const status = oneOf(fd, "status", "Status", JOB_STATUSES);
    const previous = await setJobStatus(id, status);
    if (previous === status) return { toast: `Job ${id} is already ${status}` };
    return {
      toast: `Job ${id} marked ${status}`,
      detail: status === "Completed" ? "Ready to invoice" : `Was ${previous}`,
      undo: `job:${id}:${previous}`,
      log: { kind: "job", text: `marked job ${id} ${status}`, href: `/jobs/${id}` },
    };
  });
}
