import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { recordPayment, undoPayment, voidInvoice } from "@/actions/invoices";
import ActionForm from "@/components/forms/ActionForm";
import Field, { Options } from "@/components/forms/Field";
import PageHeader from "@/components/layout/PageHeader";
import DataTable from "@/components/ui/DataTable";
import QuickBooksCard from "@/components/invoices/QuickBooksCard";
import PaidStamp from "@/components/invoices/PaidStamp";
import { WhatsAppIcon } from "@/components/ui/SendWhatsApp";
import PrintButton from "@/components/ui/PrintButton";
import StatusPill from "@/components/ui/StatusPill";
import TrackRecent from "@/components/ui/TrackRecent";
import { business } from "@/config/business";
import { invoiceStatus, invoiceTotals, round2 } from "@/lib/billing";
import { formatDate, today as getToday } from "@/lib/dates";
import { money } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { getCustomer } from "@/server/data/customers";
import { getInvoice } from "@/server/data/invoices";
import { getQuickBooks } from "@/server/data/quickbooks";
import { quickBooksSandbox } from "@/server/quickbooks";
import { invoiceMessage, whatsappUrl } from "@/lib/whatsapp";
import { getJob } from "@/server/data/jobs";
import { PAYMENT_METHODS } from "@/types";

export default async function InvoicePage({ params }: { params: { id: string } }) {
  await requirePage("finance");
  const invoice = await getInvoice(params.id);
  if (!invoice) notFound();
  const [customer, job, quickbooks] = await Promise.all([getCustomer(invoice.customerId), getJob(invoice.jobId), getQuickBooks()]);
  const today = getToday();
  const status = invoiceStatus(invoice, today);
  const t = invoiceTotals(invoice);

  return (
    <>
      <TrackRecent href={`/invoices/${invoice.id}`} label={invoice.id} sub={customer?.name} kind="invoice" />
      <div className="no-print">
        <PageHeader back={{ href: "/invoices", label: "Invoices" }} eyebrow="BILLING" title={invoice.id} subtitle={`${customer?.name} · ${job?.service}`}><PrintButton /></PageHeader>
      </div>
      <div className="row2 invoice-row">
        <article className="cd invoice">
          {status === "Paid" && <PaidStamp invoiceId={invoice.id} date={formatDate(invoice.payments.map((p) => p.date).sort().at(-1) ?? invoice.issueDate)} />}
          <header>
            <div>
              <Image src="/logo.png" alt={business.name} width={260} height={55} priority />
              {[business.address, business.phone, business.email].filter(Boolean).map((line) => <p key={line}>{line}</p>)}
            </div>
            <div className="invoice-no">
              <h2>INVOICE</h2>
              <p><b>{invoice.id}</b></p>
              <StatusPill status={status} />
            </div>
          </header>
          <section className="invoice-info">
            <div><span>Billed to</span><b>{customer?.name}</b><p>{customer?.address}</p><p>{customer?.phone}</p><p>{customer?.email}</p></div>
            <div><span>Service</span><b>{job?.service}</b><p>Job {invoice.jobId}</p><p>{job && formatDate(job.date)}</p></div>
            <div><span>Issued</span><b>{formatDate(invoice.issueDate)}</b><span>Due</span><b>{formatDate(invoice.dueDate)}</b></div>
          </section>
          <DataTable rows={invoice.lines} columns={[
            { header: "Description", card: "title", cell: (l) => l.description },
            { header: "Qty", card: "sub", cell: (l) => <><span className="card-only">Qty </span>{l.quantity}<span className="card-only"> × {money(l.unitPrice)}</span></>, num: true },
            { header: "Unit price", className: "table-only", cell: (l) => money(l.unitPrice), num: true },
            { header: "Amount", card: "side", cell: (l) => money(round2(l.quantity * l.unitPrice)), num: true },
          ]} />
          <div className="totals">
            <div className="d-row"><span>Subtotal</span><b>{money(t.subtotal)}</b></div>
            {invoice.taxRate > 0 && <div className="d-row"><span>Tax ({invoice.taxRate}%)</span><b>{money(t.tax)}</b></div>}
            <div className="d-row total"><span>Total</span><b>{money(t.total)}</b></div>
            <div className="d-row"><span>Paid</span><b>{money(t.paid)}</b></div>
            <div className="d-row total"><span>Balance due</span><b>{money(t.balance)}</b></div>
          </div>
          <p className="invoice-thanks">Thank you for choosing {business.name}.</p>
        </article>

        <div className="stack no-print">
          <QuickBooksCard invoice={invoice} connection={quickbooks} sandbox={quickBooksSandbox} />
          {t.balance > 0 && (
            <div className="cd">
              <h3>Record payment</h3>
              <ActionForm key={`full-${t.balance}`} action={recordPayment} submit={`Mark as fully paid (${money(t.balance)})`} hidden={{ id: invoice.id, amount: String(t.balance), date: today }}>
                <Field label="Paid by" wide><select name="method"><Options values={PAYMENT_METHODS} /></select></Field>
              </ActionForm>
              <h3 className="cust-sec">Or a partial payment</h3>
              <ActionForm key={`part-${t.balance}`} action={recordPayment} submit="Add payment" buttonClass="btn ghost" hidden={{ id: invoice.id }}>
                <Field label="Amount ($)"><input name="amount" type="number" min="0.01" max={t.balance} step="0.01" required /></Field>
                <Field label="Date"><input name="date" type="date" max={today} required defaultValue={today} /></Field>
                <Field label="Paid by" wide><select name="method"><Options values={PAYMENT_METHODS} /></select></Field>
              </ActionForm>
            </div>
          )}
          {!invoice.cancelled && (
            <a id="remind" className="wa-opt" href={whatsappUrl(customer?.phone ?? "", invoiceMessage(customer?.name ?? "", { id: invoice.id, service: job?.service ?? "", total: money(t.total), balance: money(t.balance), due: formatDate(invoice.dueDate), state: t.balance <= 0 ? "paid" : status === "Overdue" ? "overdue" : "open" }))} target="_blank" rel="noreferrer">
              <span><b>{t.balance <= 0 ? "Send a thank-you" : status === "Overdue" ? "Remind them on WhatsApp" : "Tell them on WhatsApp"}</b><small>Opens with the message typed in</small></span><WhatsAppIcon />
            </a>
          )}
          <div className="cd">
            <h3>Payments</h3>
            {invoice.payments.map((p) => (
              <div className="d-row" key={p.id}>
                <span>{formatDate(p.date)} · {p.method}</span>
                <span className="d-end">
                  <b>{money(p.amount)}</b>
                  <ActionForm action={undoPayment} submit="Undo" className="inline" buttonClass="link-btn" hidden={{ id: invoice.id, paymentId: p.id }} confirm={`Remove this ${money(p.amount)} payment? The amount will show as owed again.`} />
                </span>
              </div>
            ))}
            {invoice.payments.length === 0 && <p className="sub small">No payments recorded.</p>}
          </div>
          <div className="cd">
            <h3>Internal</h3>
            <div className="d-row"><span>Job</span><b><Link className="link" href={`/jobs/${invoice.jobId}`}>{invoice.jobId}</Link></b></div>
            <div className="d-row"><span>Net revenue (before tax)</span><b>{money(t.subtotal)}</b></div>
            {!invoice.cancelled && invoice.payments.length === 0 && (
              <ActionForm action={voidInvoice} submit="Cancel invoice" className="form cancel" buttonClass="btn sm danger" hidden={{ id: invoice.id }} confirm={`Cancel ${invoice.id}? Its equipment goes back into stock and the job can be invoiced again.`} />
            )}
          </div>
        </div>
      </div>
    </>
  );
}
