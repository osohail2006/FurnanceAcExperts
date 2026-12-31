// Starting data. demoData() fills the local demo file (dates are relative to today so the dashboard looks alive).
// startingData() is used for a real database: empty, with one admin from the environment.
// To restart the demo: stop the server, delete .data/db.json and start again.
import { hashPassword } from "@/server/password";
import type { Db } from "@/server/store";
import { round2, sum } from "@/lib/billing";
import { addDays, addMonths, daysBetween, monthEnd, monthStart, today as getToday } from "@/lib/dates";
import type { Activity, Appointment, Customer, Equipment, Invoice, Job, Lead, LostReason, PhoneCall, ServiceType, ServiceVisit, Technician } from "@/types";

const VERSION = 5; // keep equal to DB_VERSION in server/store.ts

/** Shown on the login page while demo data is in use. */
export const demoLogins = [
  { name: "Admin Operations", username: "admin", password: "admin123", role: "admin" as const },
  { name: "Data Entry", username: "entry", password: "entry123", role: "data_entry" as const },
];

const empty = (): Omit<Db, "users"> => ({
  version: VERSION, leads: [], services: [], customers: [], technicians: [], equipment: [], jobs: [], invoices: [], appointments: [], expenses: [],
  loginAttempts: {}, counters: {}, trash: [], activity: [], settings: { monthlyGoal: 30000 },
  phone: { calls: [], live: [], ignored: [], lastSyncAt: null, lastError: null, webhook: null }, quickbooks: null,
});

/** A new database: no records, one administrator from ADMIN_USERNAME / ADMIN_PASSWORD (and optional ADMIN_NAME). */
export function startingData(): Db {
  const username = process.env.ADMIN_USERNAME?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!username || password.length < 10)
    throw new Error("Set ADMIN_USERNAME and ADMIN_PASSWORD (10+ characters) to create the first administrator in the new database.");
  return {
    ...empty(),
    users: [{ id: "U-1", name: process.env.ADMIN_NAME?.trim() || "Administrator", username, role: "admin", passwordHash: hashPassword(password), sessionVersion: 0 }],
    counters: { U: 1 },
  };
}

export function demoData(): Db {
  const today = getToday();

  // Name, Sale date (months back), Installation date (days after sale), Description, Lead Source, Ph, Address, Email ID
  const people: [string, number, number, string, string, string, string, string][] = [
    ["Hannah Brooks", 14, 3, "Heat pump and thermostat", "Referral", "555-0142", "12 Maple St", "hannah.b@example.com"],
    ["Greenview Café", 9, 5, "Rooftop AC service contract", "Google", "555-0178", "48 Harbor Rd", "manager@greenview.example.com"],
    ["Daniel Reyes", 7, 2, "Furnace replacement", "Facebook", "555-0119", "7 Oak Ave", "d.reyes@example.com"],
    ["Lena Fischer", 5, 4, "Mini-split, two zones", "Website", "555-0133", "91 Pine Ct", "lena.f@example.com"],
    ["Park Dental", 4, 6, "Ductless AC for clinic", "Repeat customer", "555-0165", "3 Elm Plaza", "office@parkdental.example.com"],
    ["Marcus Webb", 2, 1, "Standby generator", "Flyer", "555-0107", "22 Cedar Ln", "m.webb@example.com"],
    ["Aisha Rahman", 1, 3, "AC tune-up and new thermostat", "Referral", "555-0151", "60 Birch Way", "aisha.r@example.com"],
  ];
  const customers: Customer[] = people.map(([name, back, days, description, leadSource, phone, address, email], i) => {
    const saleDate = addMonths(today, -back);
    return { id: `C-00${i + 1}`, name, saleDate, installationDate: addDays(saleDate, days), description, leadSource, phone, address, email };
  });

  const technicians: Technician[] = [
    { id: "T-1", name: "Omar Khan", phone: "416-555-0121", services: ["Repair", "Maintenance"], active: true },
    { id: "T-2", name: "Sara Ali", phone: "416-555-0122", services: ["Installation", "Repair", "Other"], active: true },
    { id: "T-3", name: "Bilal Ahmed", phone: "416-555-0123", services: ["Maintenance", "Installation"], active: true },
  ];

  // Model #, serial prefix, units bought, buy price, sell price
  const models: [string, string, number, number, number][] = [
    ["HP-24K-WM", "WH33", 8, 640, 790],
    ["EUH-5000", "EU12", 4, 210, 285],
    ["MS-12K-2Z", "CT88", 7, 720, 890],
    ["IDF-150", "DF77", 9, 85, 130],
    ["TSTAT-D7", "DT40", 8, 58, 95],
    ["FM-1/3HP", "FM22", 3, 74, 110],
  ];
  const equipment: Equipment[] = [];
  models.forEach(([model, prefix, count, buyPrice, sellPrice], m) => {
    for (let i = 0; i < count; i++) {
      const date = addDays(addMonths(today, -7), m * 9 + Math.floor(i / 3) * 21);
      equipment.push({
        id: `E-${String(equipment.length + 1).padStart(3, "0")}`, date, invoiceNo: `SUP-${4100 + m * 10 + Math.floor(i / 3)}`, po: `PO-${880 + m * 10 + Math.floor(i / 3)}`,
        model, serial: `${prefix}-${String(10418 + i * 37 + m * 501)}`, customerAddress: "", date2: null, installationDate: null, notes: "",
        tradeInAllowance: null, coolCash: null, warrantyRegistration: "", buyPrice, sellPrice, soldOnInvoice: null, warranty: null,
      });
    }
  });
  // Units sold before this app, as they would come from the client's old sheet.
  const old = (model: string, serial: string, customer: Customer, tradeIn: number | null, coolCash: number | null, warranty: string): Equipment => ({
    id: `E-${String(equipment.length + 1).padStart(3, "0")}`, date: addMonths(today, -16), invoiceNo: "SUP-3870", po: "PO-702", model, serial,
    customerAddress: customer.address, date2: customer.saleDate, installationDate: customer.installationDate, notes: "From the old sheet",
    tradeInAllowance: tradeIn, coolCash, warrantyRegistration: warranty, buyPrice: null, sellPrice: null, soldOnInvoice: null, warranty: null,
  });
  equipment.push(old("HP-24K-WM", "WH31-99120", customers[0], 300, 150, "Registered"));
  equipment.push(old("FUR-80K-96", "FN80-55301", customers[2], 450, null, ""));
  // Older units with a warranty at every stage. [customer, model, serial, months ago, warranty years, months after the start each service was done]
  const services: ServiceVisit[] = [];
  const covered: [number, string, string, number, number, number[]][] = [
    [0, "GEN-14KW", "GN14-20871", 14, 10, [10]],
    [1, "RTU-5T", "RT05-33120", 23, 10, [11]],
    [2, "FUR-80K-96", "FN80-41177", 47, 10, [9]],
    [3, "MS-12K-2Z", "CT87-10932", 40, 5, []],
    [4, "MS-12K-2Z", "CT86-77015", 30, 10, [11, 22, 27]],
    [5, "HP-24K-WM", "WH30-61204", 29, 2, [8, 20]],
    [6, "FUR-60K-92", "FN60-90418", 34, 10, [10, 21]],
  ];
  for (const [c, model, serial, back, years, done] of covered) {
    const start = addMonths(today, -back);
    const unit = { ...old(model, serial, customers[c], null, null, "Registered"), date: addDays(start, -20), date2: start, installationDate: start, warranty: { customerId: customers[c].id, start, years } };
    equipment.push(unit);
    for (const m of done) services.push({ id: `S-${services.length + 1}`, equipmentId: unit.id, date: addMonths(start, m), notes: "Yearly maintenance" });
  }

  // [service, type, labour charge, model used, technician]
  const catalogue: [string, ServiceType, number, string | null, string][] = [
    ["AC repair", "Repair", 280, null, "T-1"],
    ["Heat pump install", "Installation", 850, "HP-24K-WM", "T-2"],
    ["Annual maintenance", "Maintenance", 165, null, "T-1"],
    ["Fan motor repair", "Repair", 220, "FM-1/3HP", "T-2"],
    ["Mini-split install", "Installation", 780, "MS-12K-2Z", "T-3"],
    ["Thermostat install", "Installation", 140, "TSTAT-D7", "T-3"],
    ["Furnace repair", "Repair", 360, null, "T-1"],
    ["Generator inspection", "Other", 190, null, "T-2"],
    ["Unit heater install", "Installation", 320, "EUH-5000", "T-3"],
    ["AC tune-up", "Maintenance", 130, null, "T-1"],
    ["Duct fan replacement", "Repair", 210, "IDF-150", "T-2"],
  ];
  const reserved = new Set<string>();
  const freeUnit = (model: string | null) =>
    model ? equipment.find((e) => e.model === model && !e.customerAddress && !e.installationDate && !reserved.has(e.id)) : undefined;

  const jobs: Job[] = [];
  const invoices: Invoice[] = [];
  let n = 0;
  for (let back = 5; back >= 0; back--) {
    const start = monthStart(addMonths(today, -back));
    const end = back === 0 ? addDays(today, -1) : monthEnd(start);
    const count = 11 + (5 - back);
    for (let i = 0; i < count; i++) {
      const date = addDays(start, Math.floor((i * 30) / count));
      if (date > end) break;
      const [service, type, charge, model, technicianId] = catalogue[n % catalogue.length];
      const customer = customers[(n * 3) % customers.length];
      n++;
      const unit = freeUnit(model);
      if (unit) reserved.add(unit.id);
      const job: Job = {
        id: `J-${2000 + n}`, customerId: customer.id, technicianId, service, type, date, charge, status: "Completed", notes: "", serviced: [],
        parts: unit ? [{ equipmentId: unit.id, warrantyYears: type === "Installation" ? 10 : 1 }] : [],
      };
      jobs.push(job);

      const age = daysBetween(date, today);
      if (age <= 3) continue; // the newest jobs are still waiting for an invoice
      const id = `INV-${1000 + invoices.length + 1}`;
      const lines = [{ description: `${service} – labour`, equipmentId: null as string | null, quantity: 1, unitPrice: charge, unitCost: 0 }];
      if (unit) {
        lines.push({ description: `${unit.model} · S/N ${unit.serial}`, equipmentId: unit.id, quantity: 1, unitPrice: unit.sellPrice ?? 0, unitCost: unit.buyPrice ?? 0 });
        Object.assign(unit, {
          soldOnInvoice: id, customerAddress: customer.address, date2: date,
          installationDate: type === "Installation" ? date : null, warrantyRegistration: n % 3 ? "Registered" : "",
          tradeInAllowance: type === "Installation" && n % 4 === 0 ? 200 : null, coolCash: type === "Installation" && n % 5 === 0 ? 100 : null,
        });
      }
      const total = sum(lines, (l) => l.quantity * l.unitPrice);
      const share = age > 40 ? 1 : n % 4 === 0 ? 0 : n % 4 === 1 ? 0.5 : 1;
      invoices.push({
        id, jobId: job.id, customerId: customer.id, issueDate: date, dueDate: addDays(date, 14), lines, taxRate: 0, cancelled: false, quickbooks: null,
        payments: share ? [{ id: `P-${invoices.length + 1}`, date: addDays(date, Math.min(age, 5)), amount: round2(total * share), method: n % 2 ? "Card" : "Bank transfer" }] : [],
      });
    }
  }

  // [day offset, time, minutes, customer, technician, service, type, status]
  const bookings: [number, string, number, number, string, string, ServiceType, Appointment["status"]][] = [
    [-2, "15:00", 60, 6, "T-2", "AC repair", "Repair", "Cancelled"],
    [0, "08:00", 60, 5, "T-3", "Thermostat check", "Maintenance", "Completed"],
    [0, "10:00", 90, 0, "T-1", "AC repair", "Repair", "Confirmed"],
    [0, "16:30", 60, 3, "T-1", "AC tune-up", "Maintenance", "Pending"],
    [0, "14:00", 180, 1, "T-2", "Heat pump install", "Installation", "Confirmed"],
    [1, "09:00", 60, 2, "T-1", "Annual maintenance", "Maintenance", "Confirmed"],
    [1, "13:30", 60, 3, "T-3", "Thermostat install", "Installation", "Pending"],
    [2, "11:00", 120, 4, "T-2", "Duct fan replacement", "Repair", "Pending"],
    [5, "10:30", 60, 5, "T-3", "Unit heater maintenance", "Maintenance", "Pending"],
  ];
  const appointments: Appointment[] = bookings.map(([day, time, minutes, c, technicianId, service, type, status], i) => ({
    id: `A-${301 + i}`, customerId: customers[c].id, technicianId, service, type, start: `${addDays(today, day)}T${time}`, minutes, status, notes: "", jobId: null, leadId: null,
  }));

  // Calls: some became the jobs above, some didn't, a few are still open.
  const leads: Lead[] = [];
  const call = (l: Partial<Lead> & Pick<Lead, "date" | "name" | "phone" | "type" | "need" | "source">): void => {
    leads.push({ id: `L-${leads.length + 1}`, email: "", address: "", status: "New", followUpOn: null, lostReason: null, closedOn: null, notes: [], customerId: null, jobId: null, ...l });
  };
  jobs.forEach((j, i) => {
    if (i % 3) return;
    const c = customers.find((x) => x.id === j.customerId)!;
    call({ date: addDays(j.date, -(i % 4)), name: c.name, phone: c.phone, email: c.email, address: c.address, type: j.type, need: j.service, source: c.leadSource, status: "Landed", closedOn: j.date, customerId: c.id, jobId: j.id });
  });
  const missed: [number, string, string, ServiceType, string, string, LostReason][] = [
    [158, "Tom Alvarez", "555-0110", "Installation", "New furnace quote", "Google", "Price too high"],
    [141, "Priya Nair", "555-0111", "Repair", "AC not cooling", "Facebook", "Chose another company"],
    [120, "Corner Bakery", "555-0112", "Maintenance", "Rooftop unit contract", "Website", "Price too high"],
    [97, "Joel Stein", "555-0113", "Installation", "Heat pump quote", "Referral", "Not ready yet"],
    [83, "Maria Lopez", "555-0114", "Repair", "Furnace short cycling", "Google", "No answer"],
    [66, "Ken Osei", "555-0115", "Other", "Generator for a cottage", "Flyer", "Outside our area"],
    [44, "Ruth Adler", "555-0116", "Installation", "Mini-split for a garage", "Google", "Price too high"],
    [31, "Sunrise Daycare", "555-0117", "Maintenance", "Two furnaces, yearly service", "Website", "Chose another company"],
    [19, "Ivan Petrov", "555-0118", "Repair", "Thermostat keeps resetting", "Google", "No answer"],
    [8, "Grace Kim", "555-0120", "Installation", "AC and furnace together", "Facebook", "Not ready yet"],
  ];
  for (const [back, name, phone, type, need, source, lostReason] of missed) {
    const date = addDays(today, -back), closedOn = addDays(date, Math.min(back, 4));
    call({ date, name, phone, type, need, source, status: "Not landed", lostReason, closedOn, followUpOn: lostReason === "Not ready yet" ? addDays(today, 20) : null, notes: [{ date: closedOn, by: demoLogins[1].name, text: `Called back. ${lostReason}.` }] });
  }
  call({ date: addDays(today, -5), name: "Nadia Haddad", phone: "555-0125", type: "Installation", need: "Quote for a 3-ton heat pump", source: "Referral", address: "14 Willow Dr", status: "Follow up", followUpOn: addDays(today, 3), notes: [{ date: addDays(today, -4), by: demoLogins[1].name, text: "Sent the quote, deciding this week." }] });
  call({ date: addDays(today, -3), name: "Peter Lang", phone: "555-0126", type: "Repair", need: "Furnace makes a loud bang", source: "Google", status: "Follow up", followUpOn: today });
  call({ date: addDays(today, -1), name: customers[4].name, phone: customers[4].phone, type: "Repair", need: "One room not cooling", source: "Repeat customer", customerId: customers[4].id });
  call({ date: today, name: "", phone: "555-0127", type: "Other", need: "Missed call, no voicemail", source: "Google" });

  // The phone log as RingCentral would deliver it: a few calls to review, some already sorted.
  const calls: PhoneCall[] = [];
  const minutesAgo = (m: number) => {
    const t = new Date(Date.now() - m * 60000);
    const [d, h] = new Intl.DateTimeFormat("sv-SE", { timeZone: process.env.BUSINESS_TIME_ZONE || undefined, dateStyle: "short", timeStyle: "short" }).format(t).split(" ");
    return `${d}T${h}`;
  };
  const ring = (at: string, number: string, callerId: string, result: PhoneCall["result"], seconds: number, answeredBy: string, state: PhoneCall["state"], leadId: string | null = null) =>
    calls.push({ id: `PC-${calls.length + 1}`, sessionId: `demo-${calls.length + 1}`, at, number, callerId, result, seconds, answeredBy, state, leadId });
  for (const l of leads.filter((x) => x.phone && x.date >= addDays(today, -30)).sort((a, b) => a.date.localeCompare(b.date)))
    if (l.date < today) ring(`${l.date}T${String(9 + (calls.length * 3) % 8).padStart(2, "0")}:${String((calls.length * 17) % 60).padStart(2, "0")}`, `416-${l.phone}`, l.name.toUpperCase(), "Answered", 95 + calls.length * 23, demoLogins[1].name, "lead", l.id);
  ring(`${addDays(today, -2)}T11:12`, "800-555-0199", "DUCT CLEANING CO", "Answered", 21, demoLogins[1].name, "ignored");
  ring(minutesAgo(340), "647-555-0188", "WEBER JONAS", "Answered", 214, demoLogins[1].name, "review");
  ring(minutesAgo(205), "905-555-0174", "TORONTO ON", "Voicemail", 38, "", "review");
  ring(minutesAgo(96), "905-555-0174", "TORONTO ON", "Missed", 0, "", "review");
  ring(minutesAgo(41), `416-${customers[1].phone}`, "GREENVIEW CAFE", "Answered", 132, demoLogins[0].name, "review");
  ring(minutesAgo(12), "289-555-0136", "OKAFOR CHIDI", "Missed", 0, "", "review");
  calls.sort((a, b) => b.at.localeCompare(a.at));

  // The last month of invoices as if they had been sent to QuickBooks: one waiting, one that failed.
  const recent = invoices.filter((i) => i.issueDate >= addDays(today, -31));
  recent.forEach((i, x) => {
    const left = recent.length - x;
    i.quickbooks = {
      state: left === 2 ? "failed" : left === 1 ? "waiting" : "sent", id: left <= 2 ? null : String(1200 + x), round: 1, at: new Date().toISOString(), note: null,
      payments: left <= 2 ? {} : Object.fromEntries(i.payments.map((p) => [p.id, `D${p.id}`])),
      error: left === 2 ? "QuickBooks didn't answer in time." : null,
    };
  });

  // A believable recent history for the overview's activity feed, newest first.
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();
  const paid = invoices.filter((i) => i.payments.length).at(-1);
  const lastInvoice = invoices.at(-1);
  const waiting = jobs.at(-1);
  const sold = equipment.find((e) => e.soldOnInvoice && e.warrantyRegistration === "Registered");
  const [admin, entry] = demoLogins.map((d) => d.name);
  const story: Omit<Activity, "id">[] = [
    ...(waiting ? [{ at: ago(12), by: admin, kind: "job" as const, text: `marked job ${waiting.id} Completed`, href: `/jobs/${waiting.id}` }] : []),
    ...(paid ? [{ at: ago(47), by: admin, kind: "money" as const, text: `recorded a payment of $${paid.payments[0].amount.toLocaleString("en-US")} on ${paid.id}`, href: `/invoices/${paid.id}` }] : []),
    { at: ago(95), by: entry, kind: "appointment", text: `booked a thermostat install for ${customers[3].name}`, href: "/appointments" },
    { at: ago(160), by: entry, kind: "customer", text: `added customer ${customers[6].name}`, href: `/customers?id=${customers[6].id}` },
    ...(lastInvoice ? [{ at: ago(250), by: admin, kind: "money" as const, text: `created invoice ${lastInvoice.id}`, href: `/invoices/${lastInvoice.id}` }] : []),
    { at: ago(300), by: entry, kind: "customer", text: `marked ${missed[9][1]} as not landed (${missed[9][6]})`, href: "/not-landed" },
    { at: ago(60 * 20), by: admin, kind: "unit", text: "added 3 units of MS-12K-2Z to the inventory", href: "/inventory" },
    ...(sold ? [{ at: ago(60 * 23), by: entry, kind: "unit" as const, text: `registered the warranty for ${sold.model} · S/N ${sold.serial}`, href: "/inventory" }] : []),
    { at: ago(60 * 26), by: entry, kind: "customer", text: "imported 7 customers from the old sheet", href: "/customers" },
    { at: ago(60 * 49), by: admin, kind: "job", text: `created job ${jobs.at(-2)?.id ?? "J-2001"} for ${customers[1].name}`, href: "/jobs" },
  ];
  const activity: Activity[] = story.map((a, i) => ({ ...a, id: `ACT-${story.length - i}` }));

  return {
    ...empty(),
    users: demoLogins.map(({ password, ...u }, i) => ({ id: `U-${i + 1}`, ...u, passwordHash: hashPassword(password), sessionVersion: 0 })),
    customers, technicians, equipment, jobs, invoices, appointments, activity, leads, services,
    phone: { calls, live: [], ignored: [{ number: "800-555-0199", name: "Duct Cleaning Co", by: demoLogins[1].name, date: addDays(today, -2) }], lastSyncAt: new Date().toISOString(), lastError: null, webhook: null },
    quickbooks: {
      demo: true, realmId: "demo", company: "Furnace & AC Experts (demo)", country: "CA", secret: "", expiresAt: 0, connectedBy: demoLogins[0].name, connectedAt: today, autoSend: true,
      item: { id: "1", name: "Services" }, taxCode: { id: "5", name: "HST ON" }, zeroTaxCode: { id: "2", name: "Exempt" }, customers: {}, broken: null,
    },
    counters: {
      U: demoLogins.length, C: customers.length, T: technicians.length, E: equipment.length, J: 2000 + n, INV: 1000 + invoices.length,
      P: invoices.length, A: 300 + appointments.length, L: leads.length, S: services.length, ACT: activity.length, PC: calls.length,
    },
  };
}
