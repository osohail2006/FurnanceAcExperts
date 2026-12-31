// Shared types. Dates are "YYYY-MM-DD" and date-times "YYYY-MM-DDTHH:mm", both in business-local time.
export type Role = "admin" | "data_entry";
export const ROLES: readonly Role[] = ["admin", "data_entry"];
/** sessionVersion goes up when the password changes or the user is removed, which signs out every old session. */
export type User = { id: string; name: string; username: string; role: Role; passwordHash: string; sessionVersion: number };
/** What the UI may know about the signed-in user. */
export type SessionUser = Omit<User, "passwordHash" | "sessionVersion">;

/** Follows the client's sheet: Name, Sale date, Installation date, Description, Lead Source, Ph, Address, Email ID. */
export type Customer = {
  id: string;
  name: string;
  saleDate: string | null;
  installationDate: string | null;
  description: string;
  leadSource: string;
  phone: string;
  address: string;
  email: string;
};
/** Suggestions only: any lead source can be typed. */
export const LEAD_SOURCES = ["Referral", "Repeat customer", "Google", "Facebook", "Website", "Flyer", "Walk-in", "Other"] as const;

/** A call or enquiry, whether or not it became a job. */
export const LEAD_STATUSES = ["New", "Follow up", "Landed", "Not landed"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export const LOST_REASONS = ["Price too high", "Chose another company", "No answer", "Not ready yet", "Outside our area", "Service we don't offer", "Other"] as const;
export type LostReason = (typeof LOST_REASONS)[number];
export type LeadNote = { date: string; by: string; text: string };
export type Lead = {
  id: string;
  /** Day the call came in. */
  date: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  type: ServiceType;
  need: string;
  source: string;
  status: LeadStatus;
  /** Day to call back: open leads, or lost ones worth another try. */
  followUpOn: string | null;
  lostReason: LostReason | null;
  /** Day it was landed or lost. */
  closedOn: string | null;
  notes: LeadNote[];
  /** Set once the caller is a customer (they may have been one already). */
  customerId: string | null;
  /** The job that landed it. */
  jobId: string | null;
};

/** One call from the phone system (RingCentral). Only the call log: never a recording. */
export const CALL_RESULTS = ["Answered", "Missed", "Voicemail"] as const;
export type CallResult = (typeof CALL_RESULTS)[number];
/**
 * review = waiting for someone to say what it was, lead = belongs to a call in Calls & leads,
 * dismissed = not a lead, ignored = from a number on the ignore list.
 */
export type PhoneCallState = "review" | "lead" | "dismissed" | "ignored";
export type PhoneCall = {
  id: string;
  /** RingCentral's id of the call, so the same call is never added twice. */
  sessionId: string;
  /** Business-local "YYYY-MM-DDTHH:mm". */
  at: string;
  /** Blank when the caller hides it. */
  number: string;
  /** Caller ID as the phone company sends it; often a city or in capitals. */
  callerId: string;
  result: CallResult;
  seconds: number;
  answeredBy: string;
  state: PhoneCallState;
  leadId: string | null;
};
/** A call going on right now, from RingCentral's live events. Kept for a short time only. */
export type LiveCall = { sessionId: string; number: string; callerId: string; since: string; status: "ringing" | "answered"; parties: Record<string, string> };
export type IgnoredNumber = { number: string; name: string; by: string; date: string };
/** Everything about the phone connection that is kept with the data. The keys themselves live in environment variables. */
export type PhoneData = {
  /** Newest first. */
  calls: PhoneCall[];
  live: LiveCall[];
  ignored: IgnoredNumber[];
  lastSyncAt: string | null;
  lastError: string | null;
  /** The live-events subscription at RingCentral. */
  webhook: { id: string; address: string; expiresAt: string } | null;
};

export const SERVICE_TYPES = ["Repair", "Installation", "Maintenance", "Other"] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

export type Technician = { id: string; name: string; phone: string; services: ServiceType[]; active: boolean };

/**
 * One physical unit, one row of the client's inventory sheet:
 * Date, Invoice No, PO, MODEL #, SERIAL #, CUSTOMER ADRESS, Date, Installation Date, Notes,
 * Trade in allowance, Cool Cash, Warranty registration.
 * The sheet has two "Date" columns with no agreed meaning yet, so they are `date` and `date2`.
 */
export type Equipment = {
  id: string;
  date: string | null;
  invoiceNo: string;
  po: string;
  model: string;
  serial: string;
  customerAddress: string;
  date2: string | null;
  installationDate: string | null;
  notes: string;
  tradeInAllowance: number | null;
  coolCash: number | null;
  warrantyRegistration: string;
  /** Not in the client's sheet. Optional, admin only; used for invoices and profit. */
  buyPrice: number | null;
  sellPrice: number | null;
  /** Set while one of this app's invoices has sold the unit. */
  soldOnInvoice: string | null;
  /** Warranty entered by hand, for units sold before this app. Units sold on a job take theirs from the job. */
  warranty: { customerId: string; start: string; years: number } | null;
};
/** A yearly service recorded by hand. Services done as a job come from the job's `serviced` units. */
export type ServiceVisit = { id: string; equipmentId: string; date: string; notes: string };
export const UNIT_STATUSES = ["In stock", "Sold", "Installed"] as const;
export type UnitStatus = (typeof UNIT_STATUSES)[number];

export const JOB_STATUSES = ["Scheduled", "In progress", "Completed", "Cancelled"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];
/** A unit from stock noted on the job, with the warranty given on it (0 = none). It leaves stock when the invoice is generated. */
export type JobPart = { equipmentId: string; warrantyYears: number };
/** A service record: what was done, for whom, when and by whom. */
export type Job = {
  id: string;
  customerId: string;
  technicianId: string;
  service: string;
  type: ServiceType;
  date: string;
  status: JobStatus;
  /** Labour / service charge, before equipment. */
  charge: number;
  parts: JobPart[];
  /** Units under warranty that got their yearly service on this job (Maintenance jobs only). */
  serviced: string[];
  notes: string;
};

/** unitCost is what the business paid, frozen at invoice time so later price changes don't alter past profit. */
export type InvoiceLine = { description: string; equipmentId: string | null; quantity: number; unitPrice: number; unitCost: number };
export const PAYMENT_METHODS = ["Cash", "Card", "Bank transfer", "Cheque"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type Payment = { id: string; date: string; amount: number; method: PaymentMethod };
export type Invoice = {
  id: string;
  jobId: string;
  customerId: string;
  issueDate: string;
  dueDate: string;
  lines: InvoiceLine[];
  taxRate: number;
  payments: Payment[];
  cancelled: boolean;
  /** Null = never queued for QuickBooks. */
  quickbooks: InvoiceQuickBooks | null;
};
/**
 * What QuickBooks knows about an invoice. waiting = to be sent, sending = on its way, sent = up to date there,
 * failed = needs a look, voided = cancelled there too.
 */
export type QuickBooksState = "waiting" | "sending" | "sent" | "failed" | "voided";
export type InvoiceQuickBooks = {
  state: QuickBooksState;
  /** The invoice's id in QuickBooks once it is there. */
  id: string | null;
  /** Goes up each time the invoice is created there again (after a cancel was undone). */
  round: number;
  /** Our payment id -> the payment's id in QuickBooks. */
  payments: Record<string, string>;
  at: string;
  error: string | null;
  /** Worth knowing but not an error, e.g. a different total because of the tax code. */
  note: string | null;
};
/** The connection to the company's QuickBooks Online. */
export type QuickBooksConnection = {
  demo: boolean;
  realmId: string;
  company: string;
  country: string;
  /** Encrypted tokens; never leave the server. */
  secret: string;
  expiresAt: number;
  connectedBy: string;
  connectedAt: string;
  /** Send new invoices, payments and cancellations by themselves. */
  autoSend: boolean;
  item: { id: string; name: string } | null;
  taxCode: { id: string; name: string } | null;
  zeroTaxCode: { id: string; name: string } | null;
  /** Our customer id -> the customer's id in QuickBooks. */
  customers: Record<string, string>;
  /** Set when QuickBooks refuses the saved connection: someone has to connect again. */
  broken: string | null;
};

export type InvoiceStatus = "Paid" | "Partly paid" | "Unpaid" | "Overdue" | "Cancelled";

export const APPOINTMENT_STATUSES = ["Pending", "Confirmed", "In progress", "Completed", "Cancelled"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];
export type Appointment = {
  id: string;
  customerId: string;
  technicianId: string;
  service: string;
  type: ServiceType;
  start: string;
  minutes: number;
  status: AppointmentStatus;
  notes: string;
  jobId: string | null;
  /** The call this visit came from. Its job lands the lead. */
  leadId: string | null;
};

/** Not shown in the app for now (the client wants revenue only); kept so recorded data isn't lost. */
export const EXPENSE_CATEGORIES = ["Wages", "Rent & utilities", "Vehicle & fuel", "Tools & supplies", "Marketing", "Other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type Expense = { id: string; date: string; category: ExpenseCategory; description: string; amount: number };

/** Result of a form submission; `ok` changes on every success so forms can reset. `notice` is a success message. */
export type FormState = { error?: string; ok?: number; notice?: string };

/** The message that pops up after an action. `fix` says how to put an error right; `undo` is a token for the undo action. */
export type Toast = { id: string; kind: "success" | "error"; title: string; detail?: string; fix?: string; undo?: string; link?: { label: string; href: string } };

/** One line of the overview's activity feed. `text` follows the person's name: "Sara Ali" + " added customer Lee". */
export const ACTIVITY_KINDS = ["job", "money", "customer", "appointment", "unit"] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];
export type Activity = { id: string; at: string; by: string; kind: ActivityKind; text: string; href?: string };

/** Settings the owner changes in the app itself. */
export type Settings = { monthlyGoal: number };

/** A deleted or changed record kept for a few minutes so the toast's Undo can put it back. */
export type TrashItem = { token: string; expires: number } & (
  | { kind: "calls"; record: { id: string; state: PhoneCallState; leadId: string | null }[]; unignore?: string }
  | { kind: "customer"; record: Customer }
  | { kind: "unit"; record: Equipment }
  | { kind: "lead"; record: Lead }
  | { kind: "service"; record: ServiceVisit }
  | { kind: "payment"; record: { invoiceId: string; payment: Payment } }
  | { kind: "invoice"; record: { invoiceId: string; units: { id: string; customerAddress: string }[] } }
);
