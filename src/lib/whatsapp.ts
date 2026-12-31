// WhatsApp "click to chat" links: they open WhatsApp with the message typed in. No account, key or fee is needed.
import { business } from "@/config/business";
import { addMinutes, formatLongDate, formatTime } from "@/lib/dates";

export const phoneDigits = (s: string) => s.replace(/\D/g, "");
/** Two numbers are the same if their last 10 digits are. Too short to tell gives false. */
export function samePhone(a: string, b: string) {
  const x = phoneDigits(a).slice(-10), y = phoneDigits(b).slice(-10);
  return x.length >= 7 && x === y;
}
/** International digits as WhatsApp wants them, or null when the number is incomplete. */
export function whatsappNumber(phone: string) {
  const d = phoneDigits(phone).replace(/^00/, "");
  if (phone.trim().startsWith("+") || phone.trim().startsWith("00")) return d.length >= 8 ? d : null;
  if (d.length === 10) return business.phoneCountryCode + d;
  return d.length > 10 ? d : null;
}
/** Without a usable number WhatsApp opens with the message and lets you pick the contact. */
export const whatsappUrl = (phone: string, text: string) => `https://wa.me/${whatsappNumber(phone) ?? ""}?text=${encodeURIComponent(text)}`;

export type VisitDetails = { date: string; time?: string; minutes?: number; service: string; customer: string; phone: string; address: string; notes: string; ref: string };

/** The visit as a technician needs it on their phone. No prices. */
export function visitMessage(technician: string, v: VisitDetails) {
  const start = v.time ? `${v.date}T${v.time}` : "";
  return [
    `Hi ${technician.split(" ")[0]}, here is your ${v.time ? "appointment" : "job"} (${v.ref}):`,
    "",
    `*${v.service}*`,
    `Date: ${formatLongDate(v.date)}`,
    start && `Time: ${formatTime(start)}${v.minutes ? ` - ${formatTime(addMinutes(start, v.minutes))}` : ""}`,
    `Customer: ${v.customer}`,
    v.phone && `Phone: ${v.phone}`,
    v.address && `Address: ${v.address}`,
    v.address && `Map: https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.address)}`,
    v.notes && `Notes: ${v.notes}`,
  ].filter((l, i) => l || i === 1).join("\n");
}
export const serviceReminder = (customer: string, unit: string, by: string) =>
  `Hi ${customer.split(" ")[0]}, this is ${business.name}. Your ${unit} is due for its yearly maintenance by ${by}. The yearly service keeps your warranty valid. Which day suits you?`;

/** For the customer: their visit, to confirm. No prices. */
export function confirmVisit(technician: string, v: VisitDetails) {
  const start = `${v.date}T${v.time ?? "09:00"}`;
  return [
    `Hi ${v.customer.split(" ")[0]}, this is ${business.name}. Your appointment:`, "",
    `*${v.service}*`, `${formatLongDate(v.date)} at ${formatTime(start)}`, v.address && `At: ${v.address}`, technician && `Technician: ${technician}`, "",
    "Please reply YES to confirm, or tell us a better time.",
  ].filter((l, i) => l || i === 1 || i === 6).join("\n");
}
export function invoiceMessage(customer: string, i: { id: string; service: string; total: string; balance: string; due: string; state: "open" | "overdue" | "paid" }) {
  const hi = `Hi ${customer.split(" ")[0]}, this is ${business.name}.`;
  if (i.state === "paid") return `${hi} Thank you for your payment for ${i.service} (${i.id}). It is paid in full.`;
  if (i.state === "overdue") return `${hi} A friendly reminder: ${i.balance} is still open for ${i.service} (invoice ${i.id}), due on ${i.due}. If you have already paid, please ignore this message.`;
  return `${hi} Your invoice ${i.id} for ${i.service} is ready: ${i.balance} to pay by ${i.due}. Thank you!`;
}
