import { saveCustomer } from "@/actions/customers";
import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import { LEAD_SOURCES, type Customer } from "@/types";

/** Fields in the client's order: Name, Sale date, Installation date, Description, Lead Source, Ph, Address, Email ID. */
export default function CustomerForm({ customer, leadSources = [] }: { customer?: Customer; leadSources?: string[] }) {
  const suggestions = Array.from(new Set([...LEAD_SOURCES, ...leadSources])).sort();
  return (
    <ActionForm action={saveCustomer} submit={customer ? "Save changes" : "Add customer"} hidden={customer && { id: customer.id }}>
      <Field label="Name" wide><input name="name" required maxLength={200} autoComplete="off" defaultValue={customer?.name} /></Field>
      <Field label="Sale date"><input name="saleDate" type="date" defaultValue={customer?.saleDate ?? ""} /></Field>
      <Field label="Installation date"><input name="installationDate" type="date" defaultValue={customer?.installationDate ?? ""} /></Field>
      <Field label="Description" wide><textarea name="description" rows={2} maxLength={2000} placeholder="e.g. Heat pump and thermostat" defaultValue={customer?.description} /></Field>
      <Field label="Lead Source" hint="Pick one or type your own">
        <input name="leadSource" list="lead-sources" maxLength={100} autoComplete="off" defaultValue={customer?.leadSource} />
        <datalist id="lead-sources">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
      </Field>
      <Field label="Ph"><input name="phone" type="tel" maxLength={40} defaultValue={customer?.phone} /></Field>
      <Field label="Address" wide><input name="address" maxLength={300} defaultValue={customer?.address} /></Field>
      <Field label="Email ID" wide><input name="email" type="email" defaultValue={customer?.email} /></Field>
    </ActionForm>
  );
}
