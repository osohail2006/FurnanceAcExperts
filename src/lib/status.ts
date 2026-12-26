// Maps every status label used in the app to a pill colour (see .pill-* in globals.css).
export type Tone = "g" | "a" | "r" | "b" | "n";
const tones: Record<string, Tone> = {
  Completed: "g", Confirmed: "g", "In stock": "g", Paid: "g", Active: "g", Registered: "g", Administrator: "g",
  Pending: "a", Scheduled: "a", Sold: "a", Unpaid: "a", "Not invoiced": "a", "Not registered": "a",
  "In progress": "b", "Partly paid": "b", Installed: "b", "Data entry": "b",
  Overdue: "r",
  Cancelled: "n", Inactive: "n",
};
export const toneFor = (status: string): Tone => tones[status] ?? "n";
