import "server-only";
import { customerChoices } from "@/components/forms/customerChoices";
import { today } from "@/lib/dates";
import { holdsSlot } from "@/lib/schedule";
import { listAppointments } from "@/server/data/appointments";
import { listTechnicians } from "@/server/data/technicians";

/** Choices for AppointmentForm. `withMoney` (admins only) adds customers' unpaid balances; all of this reaches the browser. */
export async function appointmentFormOptions(currentTechnicianId?: string, withMoney = false) {
  const [customers, technicians, appointments] = await Promise.all([customerChoices(withMoney), listTechnicians(), listAppointments()]);
  return {
    today: today(),
    customers,
    technicians: technicians.filter((t) => t.active || t.id === currentTechnicianId).map(({ id, name, services }) => ({ id, name, services })),
    booked: appointments.filter(holdsSlot).map(({ id, technicianId, start, minutes }) => ({ id, technicianId, start, minutes })),
  };
}
