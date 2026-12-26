// Business-wide settings. Blank contact fields are simply left off the invoice.
export const business = {
  name: "Furnace & AC Experts",
  tagline: "Heating · Cooling · Generator",
  address: "",
  phone: "",
  email: "",
  /** Default tax % on new invoices; editable on each invoice. */
  defaultTaxRate: 0,
  /** Days until an invoice is due. */
  paymentTermsDays: 14,
  /**
   * e.g. "America/Toronto". Undefined = the device's (server's) own time zone, as asked for now.
   * Hosted servers usually run on UTC, so set BUSINESS_TIME_ZONE there.
   */
  timeZone: process.env.BUSINESS_TIME_ZONE || undefined,
};
