import Link from "next/link";
import { notFound } from "next/navigation";
import { bookLead, removeLead, updateLeadStatus } from "@/actions/leads";
import ActionForm from "@/components/forms/ActionForm";
import Field, { Options } from "@/components/forms/Field";
import PageHeader from "@/components/layout/PageHeader";
import StatusPill from "@/components/ui/StatusPill";
import TrackRecent from "@/components/ui/TrackRecent";
import { addDays, formatDate, formatDateTime, today as getToday } from "@/lib/dates";
import { samePhone, whatsappUrl } from "@/lib/whatsapp";
import { requirePage } from "@/server/auth";
import { listCustomers } from "@/server/data/customers";
import { getJob } from "@/server/data/jobs";
import { callsOf } from "@/server/data/calls";
import { getLead } from "@/server/data/leads";
import { callLength } from "@/lib/callers";
import { LOST_REASONS } from "@/types";

export default async function LeadPage({ params }: { params: { id: string } }) {
  await requirePage("records");
  const lead = await getLead(params.id);
  if (!lead) notFound();
  const [customers, calls, job] = await Promise.all([listCustomers(), callsOf(lead.id), lead.jobId ? getJob(lead.jobId) : null]);
  const customer = customers.find((c) => c.id === lead.customerId) ?? customers.find((c) => samePhone(c.phone, lead.phone));
  const today = getToday();
  const who = lead.name || lead.phone;
  const landed = !!job && job.status !== "Cancelled";
  const lost = lead.status === "Not landed";
  return (
    <>
      <TrackRecent href={`/leads/${lead.id}`} label={who} sub={lead.need || lead.type} kind="lead" />
      <PageHeader back={{ href: "/leads", label: "Calls & leads" }} eyebrow={`CALL ${lead.id}`} title={who} subtitle={`${lead.need || lead.type} · called ${formatDate(lead.date)}`}>
        {lead.phone && <a className="btn ghost" href={`tel:${lead.phone}`}>Call</a>}
        {lead.phone && <a className="btn ghost" href={whatsappUrl(lead.phone, "")} target="_blank" rel="noreferrer">WhatsApp</a>}
        <Link className="btn ghost" href={`/leads/${lead.id}/edit`}>Edit</Link>
      </PageHeader>
      <div className="row2">
        <div className="cd">
          <h3>The call</h3>
          <div className="d-row"><span>Status</span><StatusPill status={lead.status} /></div>
          {lead.lostReason && <div className="d-row"><span>Reason</span><b>{lead.lostReason}</b></div>}
          {lead.followUpOn && <div className="d-row"><span>{lost ? "Try again on" : "Call back on"}</span><b className={lead.followUpOn <= today ? "warn" : undefined}>{formatDate(lead.followUpOn)}</b></div>}
          <div className="d-row"><span>Phone</span><b>{lead.phone || "—"}</b></div>
          <div className="d-row"><span>Email</span><b>{lead.email || "—"}</b></div>
          <div className="d-row"><span>Address</span><b>{lead.address || "—"}</b></div>
          <div className="d-row"><span>Service type</span><b>{lead.type}</b></div>
          <div className="d-row"><span>Lead source</span><b>{lead.source || "—"}</b></div>
          <div className="d-row"><span>Customer</span><b>{customer ? <Link className="link" href={`/customers?id=${customer.id}`}>{customer.name}, already on file</Link> : "New: added when you land the call"}</b></div>
          {calls.length > 0 && (
            <>
              <h3 className="cust-sec">Phone calls</h3>
              {calls.map((c) => <div className="d-row" key={c.id}><span>{formatDateTime(c.at)}{c.seconds ? ` · ${callLength(c.seconds)}` : ""}{c.answeredBy && ` · ${c.answeredBy}`}</span><StatusPill status={c.result} /></div>)}
            </>
          )}
          <h3 className="cust-sec">Notes</h3>
          <ul className="hist">{lead.notes.map((n, i) => <li key={i}><b>{n.text}</b><span>{formatDate(n.date)} · {n.by}</span></li>)}</ul>
          {!lead.notes.length && <p className="sub small">No notes yet.</p>}
        </div>
        <div className="stack">
          {landed ? (
            <div className="cd">
              <h3>Landed</h3>
              <div className="d-row"><span>Job</span><b><Link className="link" href={`/jobs/${job.id}`}>{job.id} · {job.service}</Link></b></div>
              <div className="d-row"><span>Job status</span><StatusPill status={job.status} /></div>
            </div>
          ) : (
            <>
              <div className="cd">
                <h3>{lost ? "Landed after all?" : "Land it"}</h3>
                <p className="sub small">{job ? `Its job ${job.id} was cancelled. ` : ""}{customer ? "Opens the form filled in for this customer." : "Adds them as a customer and opens the form filled in."}</p>
                <div className="btn-row">
                  <ActionForm action={bookLead} submit="Create job" className="inline" buttonClass="btn accent" hidden={{ id: lead.id, what: "job" }} />
                  <ActionForm action={bookLead} submit="Book a visit first" className="inline" buttonClass="btn ghost" hidden={{ id: lead.id, what: "visit" }} />
                </div>
              </div>
              <div className="cd">
                <h3>{lost ? "Open it again" : "Call back later"}</h3>
                <ActionForm key={`f${lead.status}`} action={updateLeadStatus} submit="Set call back" buttonClass="btn ghost" hidden={{ id: lead.id, to: "Follow up" }}>
                  <Field label="Call back on" wide><input name="followUpOn" type="date" required min={today} defaultValue={addDays(today, 2)} /></Field>
                  <Field label="Note (optional)" wide><textarea name="note" rows={2} maxLength={2000} placeholder="What was said" /></Field>
                </ActionForm>
              </div>
              {!lost && (
                <div className="cd">
                  <h3>Didn&apos;t land</h3>
                  <ActionForm key={`l${lead.status}`} action={updateLeadStatus} submit="Mark as not landed" buttonClass="btn ghost" hidden={{ id: lead.id, to: "Not landed" }}>
                    <Field label="Why" wide>
                      <select name="lostReason" required defaultValue=""><option value="" disabled>Choose a reason</option><Options values={LOST_REASONS} /></select>
                    </Field>
                    <Field label="Try again on (optional)" wide><input name="followUpOn" type="date" min={today} /></Field>
                    <Field label="Note (optional)" wide><textarea name="note" rows={2} maxLength={2000} /></Field>
                  </ActionForm>
                </div>
              )}
              <div className="danger-zone">
                <div><b>Delete this call</b><span>For a wrong number or a double entry. It leaves the counts too.</span></div>
                <ActionForm action={removeLead} submit="Delete call" className="form cancel" buttonClass="btn sm danger" hidden={{ id: lead.id }} confirm={`Delete the call from ${who}? It will no longer be counted.`} />
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
