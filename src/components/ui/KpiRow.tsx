"use client";
import { useState, type ReactNode } from "react";

/** A row of KpiCards with one button at the side that opens or closes the details of all of them at once. */
export default function KpiRow({ className = "", children }: { className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`kp-x${open ? " open" : ""}`}>
      <div className={`kp ${className}`}>{children}</div>
      <button type="button" className="kp-toggle" aria-expanded={open} aria-label={open ? "Hide details" : "Show details"} title={open ? "Hide details" : "Show details"} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
    </div>
  );
}
