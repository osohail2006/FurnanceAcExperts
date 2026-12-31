"use client";
import Link from "next/link";
import { useState } from "react";
import { formatRange } from "@/lib/dates";
import { RANGES, type Range } from "@/lib/range";

/** Period chips (Today, 7 days, ...) and a custom range, kept in the address of the page `path`. */
export default function RangePicker({ range, path }: { range: Range; path: string }) {
  // On phones the choices wait behind the date.
  const [open, setOpen] = useState(false);
  return (
    <div className={`controls-left${open ? " open" : ""}`}>
      <button type="button" className="chip date" aria-expanded={open} onClick={() => setOpen(!open)}>{formatRange(range.from, range.to)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></button>
      {Object.entries(RANGES).map(([key, label]) => (
        <Link key={key} className={`chip${range.key === key ? " on" : ""}`} href={`${path}?range=${key}`} scroll={false}>{label}</Link>
      ))}
      <form className="custom-range" action={path} key={range.from + range.to}>
        <input type="date" name="from" aria-label="From" required defaultValue={range.from} />
        <input type="date" name="to" aria-label="To" required defaultValue={range.to} />
        <button className={`chip${range.key === "custom" ? " on" : ""}`}>Apply</button>
      </form>
    </div>
  );
}
