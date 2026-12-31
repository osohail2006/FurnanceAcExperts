import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import JobForm from "@/components/jobs/JobForm";
import { jobFormOptions } from "@/components/jobs/jobFormOptions";
import PageHeader from "@/components/layout/PageHeader";
import { today } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { requirePage } from "@/server/auth";
import { getAppointment } from "@/server/data/appointments";
import { getLead } from "@/server/data/leads";
import type { Job } from "@/types";

export default async function NewJobPage({ searchParams }: { searchParams: { customer?: string; appointment?: string; lead?: string; service?: string } }) {
  const user = await requirePage("records");
  const appointment = searchParams.appointment ? await getAppointment(searchParams.appointment) : null;
  if (searchParams.appointment && !appointment) notFound();
  if (appointment?.jobId) redirect(`/jobs/${appointment.jobId}`);
  if (appointment?.status === "Cancelled") {
    return (
      <>
        <PageHeader crumbs={[{ label: "Jobs", href: "/jobs" }, { label: "New job" }]} title="New job" subtitle={`Appointment ${appointment.id} is cancelled.`} />
        <div className="cd narrow">
          <p>Cancelled appointments can&apos;t be turned into a job.</p>
          <Link className="btn ghost" href="/appointments">Back to appointments</Link>
        </div>
      </>
    );
  }
  const lead = searchParams.lead ? await getLead(searchParams.lead) : null;
  const values: Partial<Job> = appointment
    ? { customerId: appointment.customerId, technicianId: appointment.technicianId, service: appointment.service, type: appointment.type, date: appointment.start.slice(0, 10), notes: appointment.notes }
    : lead
      ? { customerId: lead.customerId ?? undefined, type: lead.type, service: lead.need.slice(0, 200), date: today() }
      : { customerId: searchParams.customer, date: today(), ...(searchParams.service && { type: "Maintenance", service: "Yearly maintenance", serviced: [searchParams.service], charge: 0 }) };
  return (
    <>
      <PageHeader crumbs={[{ label: "Jobs", href: "/jobs" }, { label: "New job" }]} title="New job" subtitle={appointment ? `From appointment ${appointment.id}.` : lead ? `From the call by ${lead.name || lead.phone}. Saving it lands the call.` : "Record a service for a customer."} />
      <JobForm {...await jobFormOptions(undefined, can(user.role, "finance"))} values={values} appointmentId={appointment?.id} leadId={lead?.id} />
    </>
  );
}
