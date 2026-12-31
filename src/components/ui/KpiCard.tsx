import type { ReactNode } from "react";
import CountUp from "@/components/ui/CountUp";

type Props = { label: string; value: string; note?: string; delta?: string; down?: boolean; icon?: ReactNode; white?: boolean; tint?: "heat" | "cool" | "leaf" | "gold"; children?: ReactNode };

/**
 * Heading, big value and the line(s) under it. `children` are extra details: inside a KpiRow they stay hidden
 * until its expand button is pressed. A card with details shows one line under the value (the delta, or the note);
 * the note moves into the details when there is also a delta.
 */
export default function KpiCard({ label, value, note, delta, down, icon, white, tint, children }: Props) {
  const noteInDetails = Boolean(children && delta && note);
  return (
    <div className={`k${white ? " w" : ""}${tint ? ` tinted t-${tint}` : ""}`}>
      <div className="k-top">
        <span className="k-label">{label}</span>
        {icon}
      </div>
      <b className="k-value"><span aria-hidden="true"><CountUp value={value} /></span><span className="sr-only">{value}</span></b>
      {delta && <div><em className={`k-delta${down ? " down" : ""}`}>{delta}</em></div>}
      {note && !noteInDetails && <i className="k-note">{note}</i>}
      {children && <div className="k-more"><div>{noteInDetails && <i className="k-note">{note}</i>}{children}</div></div>}
    </div>
  );
}
