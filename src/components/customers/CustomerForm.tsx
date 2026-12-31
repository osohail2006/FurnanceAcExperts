"use client";
import { saveCustomer } from "@/actions/customers";
import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import { Section } from "@/components/forms/controls";
import { formatDate } from "@/lib/dates";
import { initials } from "@/lib/names";
import { LEAD_SOURCES, type Customer } from "@/types";

const icon = (d: string) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const PHONE = "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2";
const MAIL = "M4 6h16v12H4zM4 7l8 6 8-6";
const PIN = "M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11Zm0-9a2 2 0 1 0 0-4 2 2 0 0 0 0 4";

/** The client's sheet columns (Name, Sale date, Installation date, Description, Lead Source, Ph, Address, Email ID), grouped. */
export default function CustomerForm({ customer, leadSources = [] }: { customer?: Customer; leadSources?: string[] }) {
  const suggestions = Array.from(new Set([...LEAD_SOURCES, ...leadSources])).sort();
  return (
    <ActionForm
      action={saveCustomer}
      submit={customer ? "Save changes" : "Add customer"}
      hidden={customer && { id: customer.id }}
      draft={`customer:${customer?.id ?? "new"}`}
      summary={(v) => {
        const name = v.get("name").trim();
        const sale = v.get("saleDate"), installed = v.get("installationDate");
        return (
          <>
            <div className="sum-head"><span>{customer ? "Customer card" : "New customer"}</span>{v.get("leadSource") && <span className="sum-chip">{v.get("leadSource")}</span>}</div>
            <div className="cust-preview">
              <span className="avatar lg">{name ? initials(name) : "?"}</span>
              <b className={name ? undefined : "sum-placeholder"}>{name || "Customer name"}</b>
            </div>
            <div className="sum-sec contact">
              <div className={`sum-line${v.get("phone") ? "" : " muted"}`}>{icon(PHONE)}{v.get("phone") || "No phone yet"}</div>
              <div className={`sum-line${v.get("email") ? "" : " muted"}`}>{icon(MAIL)}{v.get("email") || "No email yet"}</div>
              <div className={`sum-line${v.get("address") ? "" : " muted"}`}>{icon(PIN)}{v.get("address") || "No address yet"}</div>
            </div>
            {(sale || installed || v.get("description")) && (
              <div className="sum-sec">
                {sale && <div className="sum-line muted">Sold {formatDate(sale)}</div>}
                {installed && <div className="sum-line muted">Installed {formatDate(installed)}</div>}
                {v.get("description") && <p className="sum-note clamp">{v.get("description")}</p>}
              </div>
            )}
          </>
        );
      }}
    >
      <Section n={1} title="Who" hint="Only the name is required.">
        <Field label="Name" wide><input name="name" required maxLength={200} autoComplete="off" placeholder="e.g. Aisha Rahman" defaultValue={customer?.name} /></Field>
        <Field label="Ph"><input name="phone" type="tel" maxLength={40} placeholder="555-0100" defaultValue={customer?.phone} /></Field>
        <Field label="Email ID"><input name="email" type="email" placeholder="name@example.com" defaultValue={customer?.email} /></Field>
      </Section>
      <Section n={2} title="Where">
        <Field label="Address" wide><input name="address" maxLength={300} placeholder="Street, city" defaultValue={customer?.address} /></Field>
      </Section>
      <Section n={3} title="The sale">
        <Field label="Sale date"><input name="saleDate" type="date" defaultValue={customer?.saleDate ?? ""} /></Field>
        <Field label="Installation date"><input name="installationDate" type="date" defaultValue={customer?.installationDate ?? ""} /></Field>
        <Field label="Lead Source" hint="Pick one or type your own" wide>
          <input name="leadSource" list="lead-sources" maxLength={100} autoComplete="off" placeholder="e.g. Referral" defaultValue={customer?.leadSource} />
          <datalist id="lead-sources">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
      </Section>
      <Section n={4} title="Description">
        <Field label="Description" wide><textarea name="description" rows={3} maxLength={2000} placeholder="e.g. Heat pump and thermostat" defaultValue={customer?.description} /></Field>
      </Section>
    </ActionForm>
  );
}
