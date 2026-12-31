// Maps every status label used in the app to a pill colour (see .pill-* in globals.css).
export type Tone = "g" | "a" | "r" | "b" | "n";
const tones: Record<string, Tone> = {
  Completed: "g", Confirmed: "g", "In stock": "g", Paid: "g", Active: "g", Registered: "g", Administrator: "g", Landed: "g", Serviced: "g", Answered: "g", Connected: "g", Ready: "g",
  Pending: "a", Scheduled: "a", Sold: "a", Unpaid: "a", "Not invoiced": "a", "Not registered": "a", "Follow up": "a", "Due soon": "a", Voicemail: "a", "Not connected": "n", Demo: "b",
  "In progress": "b", "Partly paid": "b", Installed: "b", "Data entry": "b", New: "b", Covered: "b",
  Overdue: "r", "At risk": "r", Terminated: "r", Missed: "r", "Needs attention": "r",
  Cancelled: "n", "Not landed": "n", Ended: "n", Inactive: "n",
};
export const toneFor = (status: string): Tone => tones[status] ?? "n";
