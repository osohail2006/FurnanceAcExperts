"use client";
import { useState } from "react";

/** On small screens a row is a card: this shows or hides its remaining details (the CSS follows aria-expanded). */
export default function RowExpand() {
  const [open, setOpen] = useState(false);
  return (
    <button type="button" className="row-x" aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? "Less" : "Details"}
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </button>
  );
}
