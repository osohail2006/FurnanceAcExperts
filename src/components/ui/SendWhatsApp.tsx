import { initials } from "@/lib/names";
import { confirmVisit, visitMessage, whatsappNumber, whatsappUrl, type VisitDetails } from "@/lib/whatsapp";
import type { Technician } from "@/types";

export const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 20l1.3-4.2A8 8 0 1 1 8.4 19L4 20Z" /><path d="M9.2 8.6c-.6 2.8 3 6.4 6 6l.6-1.6-1.9-1-.9.8a5 5 0 0 1-1.8-1.8l.8-.9-1-1.9-1.8.4Z" />
  </svg>
);

/** Opens WhatsApp with the visit typed in, for the technician you tap. The one it is booked for comes first. */
export default function SendWhatsApp({ technicians, assignedId, visit }: { technicians: Technician[]; assignedId: string; visit: VisitDetails }) {
  const people = technicians.filter((t) => t.active || t.id === assignedId).sort((a, b) => Number(b.id === assignedId) - Number(a.id === assignedId));
  const first = people[0];
  if (!first) return null;
  return (
    <div className="cd wa">
      {visit.time && (
        <>
          <h3>Confirm with the customer</h3>
          <div className="wa-list">
            <a className="wa-opt" href={whatsappUrl(visit.phone, confirmVisit(people.find((t) => t.id === assignedId)?.name ?? "", visit))} target="_blank" rel="noreferrer">
              <span className="avatar sm" aria-hidden="true">{initials(visit.customer)}</span>
              <span><b>{visit.customer}</b><small>{whatsappNumber(visit.phone) ? visit.phone : "No full number: pick the contact in WhatsApp"}</small></span>
              <WhatsAppIcon />
            </a>
          </div>
        </>
      )}
      <h3>Send to a technician on WhatsApp</h3>
      <p className="sub small">WhatsApp opens with the details typed in. You just press send.</p>
      <div className="wa-list">
        {people.map((t) => (
          <a key={t.id} className={`wa-opt${t.id === assignedId ? " on" : ""}`} href={whatsappUrl(t.phone, visitMessage(t.name, visit))} target="_blank" rel="noreferrer">
            <span className="avatar sm" aria-hidden="true">{initials(t.name)}</span>
            <span><b>{t.name}</b><small>{!whatsappNumber(t.phone) ? "No full number: pick the contact in WhatsApp" : t.id === assignedId ? "Booked for this" : t.phone}</small></span>
            <WhatsAppIcon />
          </a>
        ))}
      </div>
      <details className="wa-text"><summary>See the message</summary><pre>{visitMessage(first.name, visit)}</pre></details>
    </div>
  );
}
