import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import JobForm from "@/components/jobs/JobForm";
import { jobFormOptions } from "@/components/jobs/jobFormOptions";
import PageHeader from "@/components/layout/PageHeader";
import { today } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { getAppointment } from "@/server/data/appointments";

export default async function NewJobPage({ searchParams }: { searchParams: { customer?: string; appointment?: string } }) {
  await requirePage("records");
  const appointment = searchParams.appointment ? await getAppointment(searchParams.appointment) : null;
  if (searchParams.appointment && !appointment) notFound();
  if (appointment?.jobId) redirect(`/jobs/${appointment.jobId}`);
  if (appointment?.status === "Cancelled") {
    return (
      <>
        <PageHeader eyebrow="SERVICE JOBS" title="New job" subtitle={`Appointment ${appointment.id} is cancelled.`} />
        <div className="cd narrow">
          <p>Cancelled appointments can&apos;t be turned into a job.</p>
          <Link className="btn ghost" href="/appointments">Back to appointments</Link>
        </div>
      </>
    );
  }
  const values = appointment
    ? { customerId: appointment.customerId, technicianId: appointment.technicianId, service: appointment.service, type: appointment.type, date: appointment.start.slice(0, 10), notes: appointment.notes }
    : { customerId: searchParams.customer, date: today() };
  return (
    <>
      <PageHeader eyebrow="SERVICE JOBS" title="New job" subtitle={appointment ? `From appointment ${appointment.id}.` : "Record a service for a customer."} />
      <div className="cd narrow"><JobForm {...await jobFormOptions()} values={values} appointmentId={appointment?.id} /></div>
    </>
  );
}
