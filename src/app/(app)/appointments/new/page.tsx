import AppointmentForm from "@/components/appointments/AppointmentForm";
import { appointmentFormOptions } from "@/components/appointments/appointmentFormOptions";
import PageHeader from "@/components/layout/PageHeader";
import { isDate, today } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { requirePage } from "@/server/auth";

export default async function NewAppointmentPage({ searchParams }: { searchParams: { customer?: string; date?: string } }) {
  const user = await requirePage("records");
  const date = searchParams.date && isDate(searchParams.date) ? searchParams.date : today();
  return (
    <>
      <PageHeader crumbs={[{ label: "Appointments", href: "/appointments" }, { label: "New appointment" }]} title="New appointment" subtitle="Pick a time to see which technicians are free." />
      <AppointmentForm {...await appointmentFormOptions(undefined, can(user.role, "finance"))} values={{ customerId: searchParams.customer, start: `${date}T09:00` }} />
    </>
  );
}
