import AppointmentForm from "@/components/appointments/AppointmentForm";
import { appointmentFormOptions } from "@/components/appointments/appointmentFormOptions";
import PageHeader from "@/components/layout/PageHeader";
import { isDate, today } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { requirePage } from "@/server/auth";
import { getLead } from "@/server/data/leads";
import { SERVICE_TYPES } from "@/types";

export default async function NewAppointmentPage({ searchParams }: { searchParams: { customer?: string; date?: string; type?: string; lead?: string } }) {
  const user = await requirePage("records");
  const date = searchParams.date && isDate(searchParams.date) ? searchParams.date : today();
  const lead = searchParams.lead ? await getLead(searchParams.lead) : null;
  const from = lead ? { customerId: lead.customerId ?? undefined, type: lead.type, service: lead.need.slice(0, 200), leadId: lead.id }
    : { customerId: searchParams.customer, type: SERVICE_TYPES.find((t) => t === searchParams.type) };
  return (
    <>
      <PageHeader crumbs={[{ label: "Appointments", href: "/appointments" }, { label: "New appointment" }]} title="New appointment" subtitle={lead ? `From the call by ${lead.name || lead.phone}. The call stays open until it becomes a job.` : "Pick a time to see which technicians are free."} />
      <AppointmentForm {...await appointmentFormOptions(undefined, can(user.role, "finance"))} values={{ ...from, start: `${date}T09:00` }} />
    </>
  );
}
