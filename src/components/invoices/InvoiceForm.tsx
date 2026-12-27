"use client";
import { useState } from "react";
import { generateInvoice } from "@/actions/invoices";
import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import { MoneyInput, Section, SumRow } from "@/components/forms/controls";
import { formatDate } from "@/lib/dates";
import { lineTotals, round2 } from "@/lib/billing";
import { money } from "@/lib/format";

type Unit = { id: string; name: string; buyPrice: number | null; sellPrice: number | null };
type Line = { equipmentId: string | null; description: string; quantity: string; unitPrice: string };
type Props = {
  jobId: string;
  /** Units that may go on this invoice (admin only, so prices are fine here). */
  units: Unit[];
  initialLines: { equipmentId: string | null; description: string; quantity: number; unitPrice: number }[];
  issueDate: string;
  dueDate: string;
  taxRate: number;
  /** For the live preview. */
  billTo: { name: string; address: string };
  job: { id: string; service: string };
  businessName: string;
};

export default function InvoiceForm({ jobId, units, initialLines, issueDate, dueDate, taxRate, billTo, job, businessName }: Props) {
  const [lines, setLines] = useState<Line[]>(initialLines.map((l) => ({ ...l, quantity: String(l.quantity), unitPrice: String(l.unitPrice) })));
  const [tax, setTax] = useState(String(taxRate));
  const change = (i: number, patch: Partial<Line>) => setLines(lines.map((l, n) => (n === i ? { ...l, ...patch } : l)));
  const pick = (i: number, id: string) => {
    const unit = units.find((u) => u.id === id);
    if (unit) change(i, { equipmentId: id, description: unit.name, unitPrice: String(unit.sellPrice ?? 0) });
  };

  const numeric = lines.map((l) => ({ quantity: l.equipmentId !== null ? 1 : Number(l.quantity) || 0, unitPrice: Number(l.unitPrice) || 0 }));
  const totals = lineTotals(numeric, Number(tax) || 0);
  const cost = lines.reduce((s, l) => s + (units.find((u) => u.id === l.equipmentId)?.buyPrice ?? 0), 0);
  const chosen = new Set(lines.map((l) => l.equipmentId).filter(Boolean));

  return (
    <ActionForm
      action={generateInvoice}
      submit="Generate invoice"
      disabled={!lines.length}
      hidden={{ jobId, lines: JSON.stringify(lines) }}
      summary={(v) => (
        <>
          <div className="sum-head"><span>Invoice preview</span><span className="sum-chip">Job {job.id}</span></div>
          <div className="inv-paper">
            <div className="ip-top"><b>{businessName}</b><span>INVOICE</span></div>
            <div className="ip-meta">
              <div><small>Bill to</small><b>{billTo.name}</b>{billTo.address && <span>{billTo.address}</span>}</div>
              <div><small>Issued</small><span>{v.get("issueDate") ? formatDate(v.get("issueDate")) : "—"}</span><small>Due</small><span>{v.get("dueDate") ? formatDate(v.get("dueDate")) : "—"}</span></div>
            </div>
            <ul className="ip-lines">
              {lines.map((l, i) => (
                <li key={i}><span>{l.description || (l.equipmentId === null ? "Labour or other charge" : "Choose a unit")}{numeric[i].quantity > 1 ? ` × ${numeric[i].quantity}` : ""}</span><b>{money(round2(numeric[i].quantity * numeric[i].unitPrice))}</b></li>
              ))}
              {!lines.length && <li className="muted"><span>No lines yet</span><b>—</b></li>}
            </ul>
            <SumRow label="Subtotal">{money(totals.subtotal)}</SumRow>
            <SumRow label={`Tax (${Number(tax) || 0}%)`}>{money(totals.tax)}</SumRow>
            <SumRow label="Total" strong>{money(totals.total)}</SumRow>
          </div>
          <SumRow label="Your profit (not on the invoice)">{money(round2(totals.subtotal - cost))}</SumRow>
        </>
      )}
    >
      <Section n={1} title="Dates">
        <Field label="Issue date"><input name="issueDate" type="date" required defaultValue={issueDate} /></Field>
        <Field label="Due date"><input name="dueDate" type="date" required defaultValue={dueDate} /></Field>
      </Section>
      <Section n={2} title="What you're charging for" hint={`${job.service} for ${billTo.name}`}>
      <fieldset className="lines wide">
        <legend>Invoice lines</legend>
        <div className="line head"><span>Item</span><span>Qty</span><span>Unit price</span><span>Amount</span><span /></div>
        {lines.map((l, i) => {
          const unit = units.find((u) => u.id === l.equipmentId);
          return (
            <div key={i} className="pop-in">
              <div className="line">
                {l.equipmentId === null ? (
                  <input aria-label="Description" required maxLength={200} placeholder="Labour or other charge" value={l.description} onChange={(e) => change(i, { description: e.target.value })} />
                ) : (
                  <select aria-label="Unit" required value={l.equipmentId} onChange={(e) => pick(i, e.target.value)}>
                    <option value="" disabled>Choose a unit (model · serial #)</option>
                    {units.map((u) => <option key={u.id} value={u.id} disabled={u.id !== l.equipmentId && chosen.has(u.id)}>{u.name}</option>)}
                  </select>
                )}
                {l.equipmentId === null
                  ? <input aria-label="Quantity" type="number" min="1" step="1" required value={l.quantity} onChange={(e) => change(i, { quantity: e.target.value })} />
                  : <input aria-label="Quantity" value="1" readOnly title="One unit per line" />}
                <MoneyInput aria-label="Unit price" required value={l.unitPrice} onChange={(e) => change(i, { unitPrice: e.target.value })} />
                <b className="num">{money(round2(numeric[i].quantity * numeric[i].unitPrice))}</b>
                <button type="button" className="ur-x" aria-label="Remove line" onClick={() => setLines(lines.filter((_, n) => n !== i))}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
                </button>
              </div>
              {unit && (
                <small className={unit.buyPrice !== null && numeric[i].unitPrice < unit.buyPrice ? "bad" : undefined}>
                  {unit.buyPrice === null ? "No cost entered for this unit, so profit counts it as $0." : `Cost ${money(unit.buyPrice)} · ${money(round2(numeric[i].unitPrice - unit.buyPrice))} margin`}
                </small>
              )}
            </div>
          );
        })}
        <div className="dz-row">
          <button type="button" className="dropzone" disabled={chosen.size >= units.length} onClick={() => setLines([...lines, { equipmentId: "", description: "", quantity: "1", unitPrice: "0" }])}><b>+ Unit from inventory</b><small>{units.length - chosen.size} in stock</small></button>
          <button type="button" className="dropzone" onClick={() => setLines([...lines, { equipmentId: null, description: "", quantity: "1", unitPrice: "0" }])}><b>+ Labour / other</b><small>Any other charge</small></button>
        </div>
      </fieldset>
      </Section>
      <Section n={3} title="Tax">
        <Field label="Tax rate (%)"><input name="taxRate" type="number" min="0" max="100" step="0.01" required value={tax} onChange={(e) => setTax(e.target.value)} /></Field>
      </Section>
    </ActionForm>
  );
}
