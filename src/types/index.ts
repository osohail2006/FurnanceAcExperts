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
};
export const UNIT_STATUSES = ["In stock", "Sold", "Installed"] as const;
export type UnitStatus = (typeof UNIT_STATUSES)[number];

export const JOB_STATUSES = ["Scheduled", "In progress", "Completed", "Cancelled"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];
/** A unit from stock noted on the job. It leaves stock when the invoice is generated. */
export type JobPart = { equipmentId: string };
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
};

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
  | { kind: "customer"; record: Customer }
  | { kind: "unit"; record: Equipment }
  | { kind: "expense"; record: Expense }
  | { kind: "payment"; record: { invoiceId: string; payment: Payment } }
  | { kind: "invoice"; record: { invoiceId: string; units: { id: string; customerAddress: string }[] } }
);
