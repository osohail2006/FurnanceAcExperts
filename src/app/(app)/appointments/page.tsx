import AppointmentsView from "@/components/appointments/AppointmentsView";
import WeekBoard from "@/components/appointments/WeekBoard";
import PageHeader from "@/components/layout/PageHeader";
import { isDate, today as getToday, weekStart } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { listAppointments } from "@/server/data/appointments";
import { listCustomers } from "@/server/data/customers";
import { listTechnicians } from "@/server/data/technicians";

export default async function AppointmentsPage({ searchParams }: { searchParams: { week?: string } }) {
  await requirePage("records");
  const [appointments, customers, technicians] = await Promise.all([listAppointments(), listCustomers(), listTechnicians()]);
  const customerById = new Map(customers.map((c) => [c.id, c])), techById = new Map(technicians.map((t) => [t.id, t]));
  const today = getToday();
  const rows = appointments.map((a) => {
    const customer = customerById.get(a.customerId), tech = techById.get(a.technicianId);
    return {
      id: a.id, customer: customer?.name ?? "Unknown", phone: customer?.phone ?? "", address: customer?.address ?? "", service: a.service,
      technician: tech?.name ?? "Unknown", techPhone: tech?.phone ?? "", start: a.start, minutes: a.minutes, status: a.status, jobId: a.jobId, notes: a.notes,
    };
  });
  return (
    <>
      <PageHeader eyebrow="APPOINTMENTS" title="Appointment tracker" subtitle="Every appointment, its service, technician and status." action={{ label: "+ New appointment", href: "/appointments/new" }}><a className="btn ghost" href="/export/appointments" download>Export</a></PageHeader>
      <WeekBoard from={weekStart(searchParams.week && isDate(searchParams.week) ? searchParams.week : today)} today={today} appointments={rows} />
      <div className="cd"><h3>All appointments</h3><AppointmentsView appointments={rows} /></div>
    </>
  );
}
