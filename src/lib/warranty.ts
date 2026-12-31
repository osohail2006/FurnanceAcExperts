// Yearly maintenance rules for units sold with a warranty. Pure, so every page and report agrees.
import { business } from "@/config/business";
import { addDays, addMonths, daysBetween } from "@/lib/dates";

export const DUE_SOON_DAYS = 60;

/** done: serviced · missed: the year ended without a service · due: this year, not yet · upcoming · void: after the warranty was terminated */
export type YearState = "done" | "missed" | "due" | "upcoming" | "void";
export type WarrantyYear = { n: number; from: string; to: string; state: YearState; servicedOn: string | null };
export const WARRANTY_STATUSES = ["At risk", "Due soon", "Covered", "Serviced", "Terminated", "Ended"] as const;
export type WarrantyStatus = (typeof WARRANTY_STATUSES)[number];
export type Assessment = {
  schedule: WarrantyYear[];
  status: WarrantyStatus;
  /** Last day of the warranty as sold. */
  until: string;
  /** Day it ended early because too many yearly services were missed in a row. */
  terminatedOn: string | null;
  /** Years missed in a row up to now. */
  missedInARow: number;
  /** The warranty year running today, if any. */
  current: WarrantyYear | null;
};

/**
 * Year 1 starts on the warranty's first day; each year needs one service before it ends.
 * Missing `business.missedYearsEndWarranty` years in a row terminates the warranty.
 */
export function assessWarranty(w: { start: string; years: number }, visits: string[], today: string): Assessment {
  const sorted = [...visits].sort();
  const schedule: WarrantyYear[] = [];
  let missed = 0;
  let terminatedOn: string | null = null;
  for (let n = 1; n <= w.years; n++) {
    const from = addMonths(w.start, 12 * (n - 1));
    const to = addDays(addMonths(w.start, 12 * n), -1);
    const servicedOn = sorted.find((d) => d >= from && d <= to) ?? null;
    let state: YearState;
    if (terminatedOn) state = "void";
    else if (servicedOn) { state = "done"; missed = 0; }
    else if (to < today) {
      state = "missed";
      if (++missed >= business.missedYearsEndWarranty) terminatedOn = addDays(to, 1);
    } else state = from <= today ? "due" : "upcoming";
    schedule.push({ n, from, to, state, servicedOn });
  }
  const until = schedule[schedule.length - 1].to;
  const current = terminatedOn ? null : schedule.find((y) => y.from <= today && y.to >= today) ?? null;
  const status: WarrantyStatus =
    terminatedOn ? "Terminated"
    : until < today ? "Ended"
    : current?.state === "done" ? "Serviced"
    : missed >= business.missedYearsEndWarranty - 1 ? "At risk"
    : current && daysBetween(today, current.to) <= DUE_SOON_DAYS ? "Due soon"
    : "Covered";
  return { schedule, status, until, terminatedOn, missedInARow: missed, current };
}
/** Still running: the yearly service matters. */
export const isRunning = (s: WarrantyStatus) => s !== "Terminated" && s !== "Ended";
