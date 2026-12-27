import Link from "next/link";
import { notFound } from "next/navigation";
import AppointmentForm from "@/components/appointments/AppointmentForm";
import { appointmentFormOptions } from "@/components/appointments/appointmentFormOptions";
import PageHeader from "@/components/layout/PageHeader";
import { formatDateTime } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { requirePage } from "@/server/auth";
import { getAppointment } from "@/server/data/appointments";

export default async function EditAppointmentPage({ params }: { params: { id: string } }) {
  const user = await requirePage("records");
  const appointment = await getAppointment(params.id);
  if (!appointment) notFound();
  return (
    <>
      <PageHeader crumbs={[{ label: "Appointments", href: "/appointments" }, { label: appointment.id }]} title={`Appointment ${appointment.id}`} subtitle={formatDateTime(appointment.start)}>
        {appointment.jobId ? <Link className="btn ghost" href={`/jobs/${appointment.jobId}`}>View job {appointment.jobId}</Link>
          : appointment.status !== "Cancelled" && <Link className="btn ghost" href={`/jobs/new?appointment=${appointment.id}`}>Create job</Link>}
      </PageHeader>
      {appointment.jobId ? (
        <div className="cd narrow">
          <p>This appointment is linked to job <Link className="link" href={`/jobs/${appointment.jobId}`}>{appointment.jobId}</Link>. Change its details and status from the job.</p>
        </div>
      ) : (
        <AppointmentForm {...await appointmentFormOptions(appointment.technicianId, can(user.role, "finance"))} values={appointment} />
      )}
    </>
  );
}
