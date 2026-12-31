import "server-only";
import { formatDate, formatTime } from "@/lib/dates";
import { callerName, showPhone } from "@/lib/callers";
import { money } from "@/lib/format";
import { samePhone, serviceReminder, whatsappUrl } from "@/lib/whatsapp";
import { read } from "@/server/store";
import { openDues, uninvoicedJobs } from "@/server/data/reports";
import { listWarranties } from "@/server/data/warranties";

export type NextItem = { key: string; tint: "heat" | "cool" | "leaf" | "gold"; icon: string; title: string; sub: string; href: string; act: { label: string; href: string; out?: boolean } };

/** The few things worth doing now, most urgent first, each with the one button that gets it done. Money only `withMoney`. */
export async function nextUp(today: string, withMoney: boolean): Promise<{ items: NextItem[]; more: number }> {
  const db = await read();
  const items: NextItem[] = [];
  const customer = new Map(db.customers.map((c) => [c.id, c]));

  const numbers = new Set<string>();
  for (const c of db.phone.calls) {
    if (c.state !== "review" || c.result === "Answered" || !c.number || numbers.has(c.number)) continue;
    numbers.add(c.number);
    const known = db.customers.find((x) => samePhone(x.phone, c.number))?.name;
    items.push({ key: c.id, tint: "heat", icon: "/leads", title: `Call back ${known ?? (callerName(c.callerId) || showPhone(c.number))}`, sub: `${c.result === "Voicemail" ? "Left a voicemail" : "Missed call"}, ${c.at.startsWith(today) ? formatTime(c.at) : formatDate(c.at.slice(0, 10))}`, href: "/leads", act: { label: "Call", href: `tel:${c.number}`, out: true } });
  }
  for (const l of db.leads) {
    if (!(l.status === "Follow up" && (!l.followUpOn || l.followUpOn <= today)) && l.status !== "New") continue;
    items.push({ key: l.id, tint: "heat", icon: "/leads", title: `${l.status === "New" ? "Follow up with" : "Call back"} ${l.name || l.phone}`, sub: l.need || l.type, href: `/leads/${l.id}`, act: l.phone ? { label: "Call", href: `tel:${l.phone}`, out: true } : { label: "Open", href: `/leads/${l.id}` } });
  }
  if (withMoney) {
    for (const j of (await uninvoicedJobs()).slice(-3).reverse())
      items.push({ key: j.id, tint: "leaf", icon: "/invoices", title: `Invoice ${customer.get(j.customerId)?.name ?? j.id}`, sub: `${j.service}, done ${formatDate(j.date)}`, href: `/jobs/${j.id}`, act: { label: "Invoice", href: `/invoices/new?job=${j.id}` } });
    for (const i of db.invoices.filter((x) => x.quickbooks?.state === "failed").slice(0, 2))
      items.push({ key: `qb${i.id}`, tint: "gold", icon: "/connections", title: `${i.id} didn't reach QuickBooks`, sub: i.quickbooks?.error ?? "", href: `/invoices/${i.id}`, act: { label: "Look", href: `/invoices/${i.id}` } });
    for (const d of (await openDues(today)).filter((x) => x.status === "Overdue").slice(0, 3))
      items.push({ key: d.id, tint: "gold", icon: "/invoices", title: `${d.customer} owes ${money(d.balance)}`, sub: `${d.id}, due ${formatDate(d.dueDate)}`, href: `/invoices/${d.id}`, act: { label: "Remind", href: `/invoices/${d.id}#remind` } });
  }
  for (const w of (await listWarranties()).filter((x) => x.current?.state === "due" && x.status === "At risk").slice(0, 2)) {
    const c = customer.get(w.customerId);
    items.push({ key: w.unitId, tint: "cool", icon: "/maintenance", title: `Yearly service for ${c?.name ?? "a customer"}`, sub: `${w.unit}, by ${formatDate(w.current!.to)}`, href: `/maintenance/${w.unitId}`, act: { label: "WhatsApp", href: whatsappUrl(c?.phone ?? "", serviceReminder(c?.name ?? "", w.unit, formatDate(w.current!.to))), out: true } });
  }
  return { items: items.slice(0, 6), more: Math.max(0, items.length - 6) };
}
