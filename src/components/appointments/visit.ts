import type { VisitDetails } from "@/lib/whatsapp";

export type AppointmentRow = {
  id: string; customer: string; phone: string; address: string; service: string; technician: string; techPhone: string;
  start: string; minutes: number; status: string; jobId: string | null; notes: string;
};
export const visitOf = (a: Pick<AppointmentRow, "id" | "customer" | "phone" | "address" | "service" | "start" | "minutes" | "notes">): VisitDetails =>
  ({ date: a.start.slice(0, 10), time: a.start.slice(11, 16), minutes: a.minutes, service: a.service, customer: a.customer, phone: a.phone, address: a.address, notes: a.notes, ref: a.id });
