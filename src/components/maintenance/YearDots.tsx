import type { YearState } from "@/lib/warranty";

const LABEL: Record<YearState, string> = { done: "serviced", missed: "missed", due: "due this year", upcoming: "coming up", void: "warranty ended" };

/** One mark per warranty year. The mark's shape says the state as well as its colour. */
export default function YearDots({ states }: { states: YearState[] }) {
  return (
    <span className="ydots" role="img" aria-label={states.map((s, i) => `Year ${i + 1} ${LABEL[s]}`).join(", ")}>
      {states.map((s, i) => <i key={i} className={`y-${s}`} title={`Year ${i + 1}: ${LABEL[s]}`}>{s === "done" ? "✓" : s === "missed" ? "×" : ""}</i>)}
    </span>
  );
}
