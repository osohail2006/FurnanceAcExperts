"use client";
import { useEffect, useState } from "react";

/** "PAID" stamp on a fully paid invoice. It lands with a thump the first time this browser sees it paid, then just sits there. */
export default function PaidStamp({ invoiceId, date }: { invoiceId: string; date: string }) {
  const [land, setLand] = useState(false);
  useEffect(() => {
    const key = `stamped:${invoiceId}`;
    try {
      if (!localStorage.getItem(key)) {
        setLand(true);
        localStorage.setItem(key, "1");
      }
    } catch {
      // No storage: show it without the animation.
    }
  }, [invoiceId]);
  return (
    <div className={`paid-stamp${land ? " land" : ""}`} aria-label="Paid in full">
      <b>PAID</b>
      <span>{date}</span>
    </div>
  );
}
