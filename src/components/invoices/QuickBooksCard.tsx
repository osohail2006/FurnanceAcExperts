import Link from "next/link";
import { sendToQuickBooks } from "@/actions/connections";
import ActionForm from "@/components/forms/ActionForm";
import type { Invoice, QuickBooksConnection } from "@/types";

export const quickBooksLabel = (i: Pick<Invoice, "quickbooks">) =>
  (i.quickbooks ? { waiting: "Waiting", sending: "Sending", sent: "In QuickBooks", failed: "Failed", voided: "Voided" }[i.quickbooks.state] : "Not sent");

/** Where this invoice stands in QuickBooks, on the invoice page. */
export default function QuickBooksCard({ invoice, connection, sandbox }: { invoice: Invoice; connection: QuickBooksConnection | null; sandbox: boolean }) {
  const qb = invoice.quickbooks;
  if (!connection) return <p className="hint-bar">Invoices can go to QuickBooks by themselves. <Link className="link" href="/connections">Connect it →</Link></p>;
  const state = qb?.state ?? "none";
  const moving = !connection.broken && (state === "waiting" || state === "sending");
  const text = {
    none: ["Not in QuickBooks", invoice.cancelled ? "Cancelled before it was sent." : "Made before the connection, so it was not sent."],
    waiting: ["Sending to QuickBooks…", "You can leave this page."], sending: ["Sending to QuickBooks…", "You can leave this page."],
    sent: ["In QuickBooks", `With ${Object.keys(qb?.payments ?? {}).length ? "its payments" : "no payments yet"}. Changes here follow by themselves.`],
    failed: ["Didn't reach QuickBooks", qb?.error ?? ""], voided: ["Voided in QuickBooks", "It was cancelled here, so it is void there too."],
  }[state];
  return (
    <div className={`cd qb qb-${moving ? "moving" : state}`}>
      <span className="qb-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d={state === "failed" || connection.broken ? "M12 7v6m0 4h.01" : moving ? "M20 12a8 8 0 1 1-2.5-5.8M20 3v4h-4" : state === "sent" ? "m6 12.5 4 4 8-9" : "M7 12h10"} /></svg></span>
      <div className="qb-text">
        <b>{connection.broken ? "QuickBooks is disconnected" : text[0]} {connection.demo && <span className="demo-tag">Demo</span>}</b>
        <span>{connection.broken ? "An administrator has to connect it again." : text[1]}</span>
        {qb?.note && <span className="warn">{qb.note}</span>}
        {state === "sent" && !connection.demo && qb?.id && <a className="link" href={`https://${sandbox ? "app.sandbox." : ""}qbo.intuit.com/app/invoice?txnId=${encodeURIComponent(qb.id)}`} target="_blank" rel="noreferrer">Open in QuickBooks ↗</a>}
      </div>
      {connection.broken ? <Link className="btn sm ghost" href="/connections">Connect</Link>
        : (state === "failed" || (state === "none" && !invoice.cancelled)) && <ActionForm action={sendToQuickBooks} submit={state === "failed" ? "Try again" : "Send it"} className="inline" buttonClass="btn sm" hidden={{ id: invoice.id }} />}
    </div>
  );
}
