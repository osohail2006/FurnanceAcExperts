// Rules for a single unit of equipment. Used by the server and by the forms.
import type { Equipment, UnitStatus } from "@/types";

/** Installed once it has an installation date; sold once it has a customer address or one of our invoices sold it. */
export function unitStatus(e: Pick<Equipment, "installationDate" | "customerAddress" | "soldOnInvoice">): UnitStatus {
  if (e.installationDate) return "Installed";
  if (e.customerAddress.trim() || e.soldOnInvoice) return "Sold";
  return "In stock";
}
export const inStock = (e: Pick<Equipment, "installationDate" | "customerAddress" | "soldOnInvoice">) => unitStatus(e) === "In stock";

/** "Model XC-24 · S/N 1234", used in dropdowns and on invoices. */
export function unitName(e: Pick<Equipment, "id" | "model" | "serial">) {
  return [e.model.trim(), e.serial.trim() && `S/N ${e.serial.trim()}`].filter(Boolean).join(" · ") || e.id;
}

const NOT_REGISTERED = /^(no|n|none|pending|not registered|not done|-+)$/i;
/** The sheet keeps warranty registration as free text ("Yes", a date, a number...). Blank or "No" means not registered. */
export const warrantyRegistered = (e: Pick<Equipment, "warrantyRegistration">) => {
  const v = e.warrantyRegistration.trim();
  return v !== "" && !NOT_REGISTERED.test(v);
};
/** Sold or installed, but the warranty isn't registered yet. */
export const needsWarranty = (e: Pick<Equipment, "installationDate" | "customerAddress" | "soldOnInvoice" | "warrantyRegistration">) =>
  !inStock(e) && !warrantyRegistered(e);
