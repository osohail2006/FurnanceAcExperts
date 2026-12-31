import Link from "next/link";
import { notFound } from "next/navigation";
import AppointmentForm from "@/components/appointments/AppointmentForm";
import { appointmentFormOptions } from "@/components/appointments/appointmentFormOptions";
import PageHeader from "@/components/layout/PageHeader";
import { formatDateTime } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { requirePage } from "@/server/auth";
import { visitOf } from "@/components/appointments/visit";
import SendWhatsApp from "@/components/ui/SendWhatsApp";
import { getAppointment } from "@/server/data/appointments";
import { getCustomer } from "@/server/data/customers";
import { listTechnicians } from "@/server/data/technicians";

export default async function EditAppointmentPage({ params }: { params: { id: string } }) {
  const user = await requirePage("records");
  const appointment = await getAppointment(params.id);
  if (!appointment) notFound();
  const [customer, technicians] = await Promise.all([getCustomer(appointment.customerId), listTechnicians()]);
  return (
    <>
      <PageHeader crumbs={[{ label: "Appointments", href: "/appointments" }, { label: appointment.id }]} title={`Appointment ${appointment.id}`} subtitle={formatDateTime(appointment.start)}>
        {appointment.jobId ? <Link className="btn ghost" href={`/jobs/${appointment.jobId}`}>View job {appointment.jobId}</Link>
          : appointment.status !== "Cancelled" && <Link className="btn ghost" href={`/jobs/new?appointment=${appointment.id}`}>Create job</Link>}
      </PageHeader>
      {appointment.status !== "Cancelled" && (
        <SendWhatsApp technicians={technicians} assignedId={appointment.technicianId}
          visit={visitOf({ ...appointment, customer: customer?.name ?? "", phone: customer?.phone ?? "", address: customer?.address ?? "" })} />
      )}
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
