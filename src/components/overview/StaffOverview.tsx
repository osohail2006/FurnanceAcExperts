import Link from "next/link";
import TopBar from "@/components/overview/TopBar";
import DayAndActivity from "@/components/overview/DayAndActivity";
import KpiCard from "@/components/ui/KpiCard";
import { formatLongDate, greeting, today as getToday } from "@/lib/dates";
import { plural } from "@/lib/format";
import { holdsSlot } from "@/lib/schedule";
import { listAppointments } from "@/server/data/appointments";
import { listCustomers } from "@/server/data/customers";
import { listJobs } from "@/server/data/jobs";

/** Overview for data entry: work to do, no money. */
export default async function StaffOverview({ name }: { name: string }) {
  const today = getToday();
  const [appointments, customers, jobs] = await Promise.all([listAppointments(), listCustomers(), listJobs()]);
  const visits = appointments.filter((a) => a.start.startsWith(today) && holdsSlot(a)).length;
  const open = jobs.filter((j) => j.status === "Scheduled" || j.status === "In progress").length;
  return (
    <>
      <TopBar
        eyebrow={`Overview · ${formatLongDate(today)}`}
        title={`${greeting()}, ${name.split(" ")[0]}`}
        subtitle="Here’s what’s on today."
        highlights={[visits ? `${plural(visits, "visit")} still to do today` : "No more visits today", `${plural(open, "open job")}`]}
      />
      <div className="btn-row">
        <Link className="btn" href="/jobs/new">+ New job</Link>
        <Link className="btn ghost" href="/customers/new">+ Add customer</Link>
        <Link className="btn ghost" href="/appointments/new">+ New appointment</Link>
      </div>
      <div className="kp">
        <KpiCard white label="Appointments today" value={String(visits)} />
        <KpiCard white label="Open jobs" value={String(open)} note="Scheduled or in progress" />
        <KpiCard white label="Customers" value={String(customers.length)} />
      </div>
      <DayAndActivity today={today} withMoney={false} />
    </>
  );
}
