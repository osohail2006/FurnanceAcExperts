import { saveUnit } from "@/actions/inventory";
import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import type { Equipment } from "@/types";

/**
 * Fields in the client's order: Date, Invoice No, PO, MODEL #, SERIAL #, CUSTOMER ADRESS, Date, Installation Date,
 * Notes, Trade in allowance, Cool Cash, Warranty registration. Cost and sell price follow, for admins.
 */
export default function UnitForm({ unit }: { unit?: Equipment }) {
  const v = (n: number | null | undefined) => (n === null || n === undefined ? "" : n);
  return (
    <ActionForm action={saveUnit} submit={unit ? "Save changes" : "Add to inventory"} hidden={unit && { id: unit.id }}>
      <Field label="Date"><input name="date" type="date" defaultValue={unit?.date ?? ""} /></Field>
      <Field label="Invoice No"><input name="invoiceNo" maxLength={120} defaultValue={unit?.invoiceNo} /></Field>
      <Field label="PO"><input name="po" maxLength={120} defaultValue={unit?.po} /></Field>
      <Field label="Model #"><input name="model" maxLength={120} defaultValue={unit?.model} /></Field>
      {unit ? (
        <Field label="Serial #" wide><input name="serial" maxLength={120} defaultValue={unit.serial} /></Field>
      ) : (
        <Field label="Serial #" hint="Several units of this model? One serial # per line adds one unit each." wide>
          <textarea name="serials" rows={3} className="mono" />
        </Field>
      )}
      <Field label="Customer address" hint="Leave blank while the unit is in stock" wide><input name="customerAddress" maxLength={300} defaultValue={unit?.customerAddress} /></Field>
      <Field label="Date (2)"><input name="date2" type="date" defaultValue={unit?.date2 ?? ""} /></Field>
      <Field label="Installation date"><input name="installationDate" type="date" defaultValue={unit?.installationDate ?? ""} /></Field>
      <Field label="Notes" wide><textarea name="notes" rows={2} maxLength={2000} defaultValue={unit?.notes} /></Field>
      <Field label="Trade in allowance ($)"><input name="tradeInAllowance" type="number" min="0" step="0.01" defaultValue={v(unit?.tradeInAllowance)} /></Field>
      <Field label="Cool Cash ($)"><input name="coolCash" type="number" min="0" step="0.01" defaultValue={v(unit?.coolCash)} /></Field>
      <Field label="Warranty registration" hint='e.g. "Registered", a date or a registration number' wide><input name="warrantyRegistration" maxLength={200} defaultValue={unit?.warrantyRegistration} /></Field>
      <fieldset className="lines wide admin-only">
        <legend>Pricing <small>(admins only, not on the client&apos;s sheet, optional)</small></legend>
        <div className="two">
          <Field label="Cost ($)" hint="What you paid; used for profit"><input name="buyPrice" type="number" min="0" step="0.01" defaultValue={v(unit?.buyPrice)} /></Field>
          <Field label="Sell price ($)" hint="Suggested on invoices"><input name="sellPrice" type="number" min="0" step="0.01" defaultValue={v(unit?.sellPrice)} /></Field>
        </div>
      </fieldset>
    </ActionForm>
  );
}
