import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteService, markServiced, saveWarranty } from "@/actions/maintenance";
import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import { CustomerPicker } from "@/components/forms/controls";
import { customerChoices } from "@/components/forms/customerChoices";
import PageHeader from "@/components/layout/PageHeader";
import StatusPill from "@/components/ui/StatusPill";
import { business } from "@/config/business";
import { formatDate, today as getToday } from "@/lib/dates";
import { unitName } from "@/lib/equipment";
import { plural } from "@/lib/format";
import { can } from "@/lib/permissions";
import { isRunning, type YearState } from "@/lib/warranty";
import { serviceReminder, whatsappUrl } from "@/lib/whatsapp";
import { requirePage } from "@/server/auth";
import { getCustomer, listCustomers } from "@/server/data/customers";
import { getEquipment } from "@/server/data/equipment";
import { getWarranty } from "@/server/data/warranties";

const STATE: Record<YearState, string> = { done: "Serviced", missed: "Missed", due: "Due", upcoming: "Coming up", void: "Warranty ended" };

export default async function UnitMaintenancePage({ params }: { params: { id: string } }) {
  const user = await requirePage("records");
  const manage = can(user.role, "manage");
  const [unit, w] = await Promise.all([getEquipment(params.id), getWarranty(params.id)]);
  if (!unit || (!w && !manage)) notFound();
  const customer = w ? await getCustomer(w.customerId) : null;
  const today = getToday();
  const name = unitName(unit);
  // For a unit sold before this app, guess its customer from the address on the unit.
  const address = unit.customerAddress.trim().toLowerCase();
  const guess = !w && address ? (await listCustomers()).find((c) => c.address.trim().toLowerCase() === address) : null;
  const running = !!w && isRunning(w.status);
  return (
    <>
      <PageHeader back={{ href: "/maintenance", label: "Yearly maintenance" }} eyebrow="WARRANTY" title={unit.model || "Unit"} subtitle={[unit.serial && `S/N ${unit.serial}`, customer?.name].filter(Boolean).join(" · ") || "No warranty on file"}>
        {running && <Link className="btn ghost" href={`/appointments/new?customer=${w.customerId}&type=Maintenance`}>Book a visit</Link>}
        {running && <Link className="btn" href={`/jobs/new?customer=${w.customerId}&service=${unit.id}`}>New maintenance job</Link>}
      </PageHeader>
      <div className="row2">
        <div className="cd">
          {w ? (
            <>
              <h3>Warranty</h3>
              <div className="d-row"><span>Status</span><StatusPill status={w.status} /></div>
              <div className="d-row"><span>Customer</span><b><Link className="link" href={`/customers?id=${w.customerId}`}>{customer?.name ?? "Unknown"}</Link></b></div>
              <div className="d-row"><span>Length</span><b>{plural(w.years, "year")}, {formatDate(w.start)} to {formatDate(w.until)}</b></div>
              {w.terminatedOn && <div className="d-row"><span>Terminated</span><b className="bad">{formatDate(w.terminatedOn)}, after {business.missedYearsEndWarranty} missed years in a row</b></div>}
              {w.jobId && <div className="d-row"><span>Installed on job</span><b><Link className="link" href={`/jobs/${w.jobId}`}>{w.jobId}</Link></b></div>}
              <h3 className="cust-sec">Yearly services</h3>
              <ol className="wyears">
                {w.schedule.map((y) => (
                  <li key={y.n} className={`y-${y.state}`}>
                    <i aria-hidden="true">{y.state === "done" ? "✓" : y.state === "missed" ? "×" : y.n}</i>
                    <div><b>Year {y.n}</b><span>{formatDate(y.from)} to {formatDate(y.to)}</span></div>
                    <em>{y.servicedOn ? `Serviced ${formatDate(y.servicedOn)}` : y.state === "due" ? `Due by ${formatDate(y.to)}` : STATE[y.state]}</em>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <><h3>No warranty on file</h3><p className="sub small">Add the years you gave on this unit and it joins the yearly maintenance list.</p></>
          )}
        </div>
        <div className="stack">
          {w && (
            <div className="cd">
              <h3>Record a yearly service</h3>
              <p className="sub small">Done as a job? Tick the unit on that Maintenance job instead, so it is counted once.</p>
              <ActionForm key={w.visits.length} action={markServiced} submit="Mark as serviced" hidden={{ unitId: unit.id }}>
                <Field label="Service date" wide><input name="date" type="date" required min={w.start} max={today} defaultValue={today} /></Field>
                <Field label="Notes (optional)" wide><input name="notes" maxLength={1000} placeholder="e.g. Filter changed" /></Field>
              </ActionForm>
              {running && w.current && !w.current.servicedOn && customer && (
                <p className="wa-line"><a className="link" href={whatsappUrl(customer.phone, serviceReminder(customer.name, name, formatDate(w.current.to)))} target="_blank" rel="noreferrer">Remind {customer.name.split(" ")[0]} on WhatsApp ↗</a></p>
              )}
            </div>
          )}
          {w && w.visits.length > 0 && (
            <div className="cd">
              <h3>Services done</h3>
              {w.visits.map((v) => (
                <div className="d-row" key={v.serviceId ?? v.jobId}>
                  <span>{formatDate(v.date)}{v.notes && ` · ${v.notes}`}</span>
                  {v.jobId ? <Link className="link" href={`/jobs/${v.jobId}`}>{v.jobId}</Link>
                    : <ActionForm action={deleteService} submit="Remove" className="inline" buttonClass="link-btn" hidden={{ id: v.serviceId! }} confirm={`Remove the service of ${formatDate(v.date)}? That year will count as not serviced.`} />}
                </div>
              ))}
            </div>
          )}
          {manage && (
            <div className="cd">
              <h3>{w ? "Change the warranty" : "Add a warranty"}</h3>
              <ActionForm key={`${w?.years}-${w?.start}`} action={saveWarranty} submit="Save warranty" buttonClass="btn ghost" hidden={{ unitId: unit.id, byHand: w?.jobId ? "no" : "yes" }}>
                {!w?.jobId && <div className="field wide"><span>Customer</span><CustomerPicker customers={await customerChoices(false)} defaultValue={w?.customerId ?? guess?.id ?? ""} /></div>}
                {!w?.jobId && <Field label="Starts on"><input name="start" type="date" required max={today} defaultValue={w?.start ?? unit.installationDate ?? unit.date2 ?? ""} /></Field>}
                <Field label="Years" hint={w ? "0 takes the warranty off" : undefined}><input name="years" type="number" min={w ? 0 : 1} max="30" step="1" required defaultValue={w?.years ?? ""} /></Field>
              </ActionForm>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
