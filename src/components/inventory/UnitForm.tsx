"use client";
import { saveUnit } from "@/actions/inventory";
import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import { MoneyInput, Section, SumRow } from "@/components/forms/controls";
import StatusPill from "@/components/ui/StatusPill";
import { round2 } from "@/lib/billing";
import { formatDate } from "@/lib/dates";
import { unitStatus, warrantyRegistered } from "@/lib/equipment";
import { money, plural } from "@/lib/format";
import type { Equipment } from "@/types";

/**
 * The client's "inventory check" columns (Date, Invoice No, PO, MODEL #, SERIAL #, CUSTOMER ADRESS, Date, Installation Date,
 * Notes, Trade in allowance, Cool Cash, Warranty registration), grouped, plus cost and sell price. Admin only.
 */
export default function UnitForm({ unit }: { unit?: Equipment }) {
  const v = (n: number | null | undefined) => (n === null || n === undefined ? "" : n);
  return (
    <ActionForm
      action={saveUnit}
      submit={unit ? "Save changes" : "Add to inventory"}
      hidden={unit && { id: unit.id }}
      draft={`unit:${unit?.id ?? "new"}`}
      summary={(f) => {
        const serials = unit ? [f.get("serial")].filter((s) => s.trim()) : f.get("serials").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        const status = unitStatus({ installationDate: f.get("installationDate") || null, customerAddress: f.get("customerAddress"), soldOnInvoice: unit?.soldOnInvoice ?? null });
        const cost = f.get("buyPrice") ? Number(f.get("buyPrice")) : null;
        const price = f.get("sellPrice") ? Number(f.get("sellPrice")) : null;
        return (
          <>
            <div className="sum-head"><span>{unit ? `Unit ${unit.id}` : "Unit tag"}</span><StatusPill status={status} /></div>
            <div className="sum-who">
              <b className={f.get("model") ? undefined : "sum-placeholder"}>{f.get("model") || "Model #"}</b>
              <span>{serials.length ? (serials.length === 1 ? `S/N ${serials[0]}` : `${plural(serials.length, "unit")} will be added`) : "No serial # yet"}</span>
            </div>
            {serials.length > 1 && <div className="sum-serials">{serials.slice(0, 6).map((s) => <code key={s}>{s}</code>)}{serials.length > 6 && <small>+{serials.length - 6} more</small>}</div>}
            <div className="sum-sec">
              {f.get("date") && <div className="sum-line muted">Received {formatDate(f.get("date"))}</div>}
              {f.get("customerAddress") && <div className="sum-line muted">At {f.get("customerAddress")}</div>}
              {f.get("installationDate") && <div className="sum-line muted">Installed {formatDate(f.get("installationDate"))}</div>}
              {status !== "In stock" && <div className="sum-line"><StatusPill status={warrantyRegistered({ warrantyRegistration: f.get("warrantyRegistration") }) ? "Registered" : "Not registered"} /><span className="muted">warranty</span></div>}
            </div>
            <div className="sum-total">
              <SumRow label="Cost">{cost === null ? "Not set" : money(cost)}</SumRow>
              <SumRow label="Sell price">{price === null ? "Not set" : money(price)}</SumRow>
              {cost !== null && price !== null && <SumRow label={`Profit${serials.length > 1 ? " each" : ""}`} strong>{money(round2(price - cost))}</SumRow>}
            </div>
          </>
        );
      }}
    >
      <Section n={1} title="The unit" hint="A model # or a serial # is enough to save.">
        <Field label="Model #"><input name="model" maxLength={120} placeholder="e.g. XC-24" defaultValue={unit?.model} /></Field>
        {unit ? (
          <Field label="Serial #"><input name="serial" className="mono" maxLength={120} defaultValue={unit.serial} /></Field>
        ) : (
          <Field label="Serial #" hint="Several units of this model? One serial # per line adds one unit each." wide>
            <textarea name="serials" rows={3} className="mono" placeholder={"SN-1001\nSN-1002"} />
          </Field>
        )}
      </Section>
      <Section n={2} title="Paperwork">
        <Field label="Date"><input name="date" type="date" defaultValue={unit?.date ?? ""} /></Field>
        <Field label="Date (2)"><input name="date2" type="date" defaultValue={unit?.date2 ?? ""} /></Field>
        <Field label="Invoice No"><input name="invoiceNo" maxLength={120} defaultValue={unit?.invoiceNo} /></Field>
        <Field label="PO"><input name="po" maxLength={120} defaultValue={unit?.po} /></Field>
      </Section>
      <Section n={3} title="Customer & installation" hint="Leave blank while the unit is in stock.">
        <Field label="Customer address" wide><input name="customerAddress" maxLength={300} defaultValue={unit?.customerAddress} /></Field>
        <Field label="Installation date"><input name="installationDate" type="date" defaultValue={unit?.installationDate ?? ""} /></Field>
        <Field label="Warranty registration" hint='"Registered", a date or a number'><input name="warrantyRegistration" maxLength={200} defaultValue={unit?.warrantyRegistration} /></Field>
      </Section>
      <Section n={4} title="Money" hint="Cost and sell price are admin-only and optional; they drive profit and invoice prices.">
        <Field label="Cost" hint="What you paid"><MoneyInput big name="buyPrice" defaultValue={v(unit?.buyPrice)} /></Field>
        <Field label="Sell price" hint="Suggested on invoices"><MoneyInput big name="sellPrice" defaultValue={v(unit?.sellPrice)} /></Field>
        <Field label="Trade in allowance"><MoneyInput name="tradeInAllowance" defaultValue={v(unit?.tradeInAllowance)} /></Field>
        <Field label="Cool Cash"><MoneyInput name="coolCash" defaultValue={v(unit?.coolCash)} /></Field>
      </Section>
      <Section n={5} title="Notes">
        <Field label="Notes" wide><textarea name="notes" rows={3} maxLength={2000} defaultValue={unit?.notes} /></Field>
      </Section>
    </ActionForm>
  );
}
