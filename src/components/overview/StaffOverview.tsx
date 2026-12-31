import Link from "next/link";
import TopBar from "@/components/overview/TopBar";
import DayAndActivity from "@/components/overview/DayAndActivity";
import NextUp from "@/components/overview/NextUp";
import KpiCard from "@/components/ui/KpiCard";
import { formatLongDate, greeting, monthStart, today as getToday } from "@/lib/dates";
import { plural } from "@/lib/format";
import { season } from "@/lib/season";
import { callsToReview } from "@/server/data/calls";
import { holdsSlot } from "@/lib/schedule";
import { listAppointments } from "@/server/data/appointments";
import { listCustomers } from "@/server/data/customers";
import { callsToReturn, leadSummary } from "@/server/data/reports";
import { listJobs } from "@/server/data/jobs";

/** Overview for data entry: work to do, no money. */
export default async function StaffOverview({ name }: { name: string }) {
  const today = getToday();
  const [appointments, customers, jobs, toReturn, calls] = await Promise.all([listAppointments(), listCustomers(), listJobs(), callsToReturn(today), leadSummary(monthStart(today), today)]);
  const review = await callsToReview();
  const visits = appointments.filter((a) => a.start.startsWith(today) && holdsSlot(a)).length;
  const open = jobs.filter((j) => j.status === "Scheduled" || j.status === "In progress").length;
  return (
    <>
      <TopBar
        eyebrow={`Overview · ${formatLongDate(today)}`}
        title={`${greeting()}, ${name.split(" ")[0]}`}
        subtitle="Here’s what’s on today."
        climate={season(today)}
        highlights={[visits ? `${plural(visits, "visit")} still to do today` : "No more visits today", toReturn ? `${plural(toReturn, "call")} to return` : "No calls to return", `${plural(open, "open job")}`]}
        alerts={[...(review ? [{ text: `${plural(review, "phone call")} to sort`, href: "/leads" }] : []), ...(toReturn ? [{ text: `${plural(toReturn, "call")} to return`, href: "/leads" }] : [])]}
      />
      <div className="btn-row wide-only">
        <Link className="btn" href="/leads/new">+ New call</Link>
        <Link className="btn ghost" href="/jobs/new">+ New job</Link>
        <Link className="btn ghost" href="/customers/new">+ Add customer</Link>
        <Link className="btn ghost" href="/appointments/new">+ New appointment</Link>
      </div>
      <div className="kp kp4">
        <KpiCard white label="Calls this month" value={String(calls.calls)} note={`${calls.landed} landed · ${calls.lost} not landed`} />
        <KpiCard white label="Appointments today" value={String(visits)} />
        <KpiCard white label="Open jobs" value={String(open)} note="Scheduled or in progress" />
        <KpiCard white label="Customers" value={String(customers.length)} />
      </div>
      <NextUp today={today} withMoney={false} />
      <DayAndActivity today={today} withMoney={false} />
    </>
  );
}
