import { cookies } from "next/headers";
import LiveCalls from "@/components/calls/LiveCalls";
import Footer from "@/components/layout/Footer";
import Sidebar from "@/components/layout/Sidebar";
import Welcome from "@/components/welcome/Welcome";
import { greeting, today as getToday } from "@/lib/dates";
import { plural } from "@/lib/format";
import { holdsSlot } from "@/lib/schedule";
import { requirePage } from "@/server/auth";
import { listAppointments } from "@/server/data/appointments";
import { callsToReview, getPhone } from "@/server/data/calls";
import { callsToReturn } from "@/server/data/reports";
import { phoneMode } from "@/server/ringcentral";
import { WELCOME_COOKIE } from "@/server/toast";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePage("records");
  const [review, phone] = await Promise.all([callsToReview(), getPhone()]);
  const mode = phoneMode();
  return (
    <div className="app">
      <Welcome show={cookies().get(WELCOME_COOKIE) ? { name: user.name.split(" ")[0], greeting: greeting(), line: await dayAhead(review) } : null} />
      <Sidebar user={user} review={review} />
      <div className="main">
        {children}
        <Footer />
      </div>
      <LiveCalls live={mode === "demo" || !!phone.webhook} demo={mode === "demo"} review={review} />
    </div>
  );
}

/** The one line under the greeting: what waits today. */
async function dayAhead(review: number) {
  const today = getToday();
  const [appointments, back] = await Promise.all([listAppointments(), callsToReturn(today)]);
  const visits = appointments.filter((a) => a.start.startsWith(today) && holdsSlot(a)).length;
  const calls = review + back;
  const parts = [visits && `${plural(visits, "visit")} today`, calls && `${plural(calls, "call")} to handle`].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Nothing urgent today";
}
