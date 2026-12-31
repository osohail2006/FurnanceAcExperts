import type { Permission } from "@/lib/permissions";

export const nav: { label: string; href: string; needs: Permission }[] = [
  { label: "Overview", href: "/", needs: "records" },
  { label: "Calls & leads", href: "/leads", needs: "records" },
  { label: "Not landed", href: "/not-landed", needs: "records" },
  { label: "Customers", href: "/customers", needs: "records" },
  { label: "Appointments", href: "/appointments", needs: "records" },
  { label: "Jobs", href: "/jobs", needs: "records" },
  { label: "Yearly maintenance", href: "/maintenance", needs: "records" },
  { label: "Inventory", href: "/inventory", needs: "records" },
  { label: "Invoices & billing", href: "/invoices", needs: "finance" },
  { label: "Technicians", href: "/technicians", needs: "manage" },
  { label: "Users", href: "/users", needs: "manage" },
  { label: "Connections", href: "/connections", needs: "manage" },
];

/** The "+ New" menu: what people add most, most used first. */
export const quickAdd: { label: string; note: string; href: string; icon: string; tint: "heat" | "cool" | "leaf" | "gold"; needs: Permission }[] = [
  { label: "Call", note: "Someone phoned or asked for a quote", href: "/leads/new", icon: "/leads", tint: "heat", needs: "records" },
  { label: "Job", note: "Work done or planned", href: "/jobs/new", icon: "/jobs", tint: "cool", needs: "records" },
  { label: "Appointment", note: "Book a technician", href: "/appointments/new", icon: "/appointments", tint: "leaf", needs: "records" },
  { label: "Customer", note: "Add someone to the records", href: "/customers/new", icon: "/customers", tint: "gold", needs: "records" },
  { label: "Invoice", note: "From a finished job", href: "/invoices/new", icon: "/invoices", tint: "leaf", needs: "finance" },
];
