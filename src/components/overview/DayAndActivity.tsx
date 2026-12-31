import ActivityFeed from "@/components/overview/ActivityFeed";
import TodaySchedule, { type Visit } from "@/components/overview/TodaySchedule";
import { addDays } from "@/lib/dates";
import { listActivity } from "@/server/data/activity";
import { listAppointments } from "@/server/data/appointments";
import { listCustomers } from "@/server/data/customers";
import { listTechnicians } from "@/server/data/technicians";
import type { Appointment } from "@/types";

/** Bottom of the overview: today's schedule (with a live "now" line) next to the activity feed. */
export default async function DayAndActivity({ today, withMoney }: { today: string; withMoney: boolean }) {
  const [appointments, customers, technicians, activity] = await Promise.all([listAppointments(), listCustomers(), listTechnicians(), listActivity(8, withMoney)]);
  const customer = new Map(customers.map((c) => [c.id, c]));
  const tech = new Map(technicians.map((t) => [t.id, t]));
  const tomorrow = addDays(today, 1);
  const visit = (a: Appointment): Visit => {
    const c = customer.get(a.customerId);
    return {
      id: a.id, start: a.start, minutes: a.minutes, status: a.status, service: a.service, jobId: a.jobId,
      customer: c?.name ?? "Unknown", phone: c?.phone ?? "", address: c?.address ?? "", technician: tech.get(a.technicianId)?.name ?? "Unassigned", techPhone: tech.get(a.technicianId)?.phone ?? "", notes: a.notes,
    };
  };
  const live = appointments.filter((a) => a.status !== "Cancelled").sort((a, b) => a.start.localeCompare(b.start));
  const on = (day: string) => live.filter((a) => a.start.startsWith(day)).map(visit);
  const later = live.find((a) => a.start.slice(0, 10) > tomorrow && a.status !== "Completed");

  return (
    <div className="row2 day-row">
      <TodaySchedule today={today} todayVisits={on(today)} tomorrowVisits={on(tomorrow)} nextLater={later ? visit(later) : null} />
      <ActivityFeed items={activity} withMoney={withMoney} serverNow={Date.now()} />
    </div>
  );
}
