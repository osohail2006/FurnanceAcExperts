import { invoiceStatus, invoiceTotals, round2 } from "@/lib/billing";
import { toCsv } from "@/lib/csv";
import { today } from "@/lib/dates";
import { unitStatus } from "@/lib/equipment";
import { nameFinder } from "@/lib/names";
import { can } from "@/lib/permissions";
import { currentUser } from "@/server/auth";
import { listAppointments } from "@/server/data/appointments";
import { listCustomers } from "@/server/data/customers";
import { listEquipment } from "@/server/data/equipment";
import { listInvoices } from "@/server/data/invoices";
import { listJobs } from "@/server/data/jobs";
import { listLeads } from "@/server/data/leads";
import { listTechnicians } from "@/server/data/technicians";

export const dynamic = "force-dynamic";
type Cell = string | number | null | undefined;

/** Downloads a list as a CSV file that Excel opens. Money only for people who may see it. */
export async function GET(_: Request, { params }: { params: { list: string } }) {
  const user = await currentUser();
  if (!user) return new Response("Please sign in first.", { status: 401 });
  const finance = can(user.role, "finance");
  const customers = await listCustomers();
  const customer = nameFinder(customers);
  const day = today();
  let rows: Cell[][] | null = null;

  if (params.list === "customers")
    rows = [["Name", "Sale date", "Installation date", "Description", "Lead Source", "Ph", "Address", "Email ID"], ...customers.map((c) => [c.name, c.saleDate, c.installationDate, c.description, c.leadSource, c.phone, c.address, c.email])];
  if (params.list === "calls")
    rows = [["Called", "Name", "Phone", "Email", "Address", "Type", "Needs", "Lead source", "Status", "Call back", "Reason", "Job"], ...(await listLeads()).map((l) => [l.date, l.name, l.phone, l.email, l.address, l.type, l.need, l.source, l.status, l.followUpOn, l.lostReason, l.jobId])];
  if (params.list === "jobs" || params.list === "appointments") {
    const technician = nameFinder(await listTechnicians());
    rows = params.list === "jobs"
      ? [["Job", "Date", "Customer", "Service", "Type", "Technician", "Status", "Charge", "Notes"], ...(await listJobs()).map((j) => [j.id, j.date, customer(j.customerId), j.service, j.type, technician(j.technicianId), j.status, j.charge, j.notes])]
      : [["Appointment", "Date", "Time", "Minutes", "Customer", "Service", "Technician", "Status", "Job"], ...(await listAppointments()).map((a) => [a.id, a.start.slice(0, 10), a.start.slice(11, 16), a.minutes, customer(a.customerId), a.service, technician(a.technicianId), a.status, a.jobId])];
  }
  if (params.list === "inventory")
    rows = [["Date", "Invoice No", "PO", "MODEL #", "SERIAL #", "CUSTOMER ADRESS", "Date", "Installation Date", "Notes", ...(finance ? ["Trade in allowance", "Cool Cash"] : []), "Warranty registration", "Status"],
      ...(await listEquipment()).map((e) => [e.date, e.invoiceNo, e.po, e.model, e.serial, e.customerAddress, e.date2, e.installationDate, e.notes, ...(finance ? [e.tradeInAllowance, e.coolCash] : []), e.warrantyRegistration, unitStatus(e)])];
  if (finance && params.list === "invoices")
    rows = [["Invoice", "Customer", "Job", "Issued", "Due", "Status", "Before tax", "Tax", "Total", "Paid", "Remaining"], ...(await listInvoices()).map((i) => { const t = invoiceTotals(i); return [i.id, customer(i.customerId), i.jobId, i.issueDate, i.dueDate, invoiceStatus(i, day), t.subtotal, t.tax, t.total, t.paid, t.balance]; })];
  // One row per line, the shape QuickBooks' own "Import invoices" screen asks for (columns are matched there by hand).
  if (finance && params.list === "quickbooks")
    rows = [["InvoiceNo", "Customer", "InvoiceDate", "DueDate", "Item(Product/Service)", "ItemDescription", "ItemQuantity", "ItemRate", "ItemAmount", "TaxRate"],
      ...(await listInvoices()).filter((i) => !i.cancelled).flatMap((i) => i.lines.map((l): Cell[] => [i.id, customer(i.customerId), i.issueDate, i.dueDate, "Services", l.description, l.quantity, l.unitPrice, round2(l.quantity * l.unitPrice), i.taxRate]))];

  if (!rows) return new Response("This list doesn't exist or isn't open to you.", { status: 404 });
  return new Response(`\uFEFF${toCsv(rows)}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${params.list}-${day}.csv"`, "Cache-Control": "no-store" } });
}
