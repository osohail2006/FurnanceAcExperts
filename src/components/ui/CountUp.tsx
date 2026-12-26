"use client";
import { useEffect, useRef, useState } from "react";

const NUMBER = /-?[\d,]*\.?\d+/;

/**
 * Shows a formatted value ("$12,450.50", "18 units", "42") counting up to it when it first appears or changes.
 * Text without a number is shown as is. Off when the user prefers reduced motion.
 */
export default function CountUp({ value, ms = 700 }: { value: string; ms?: number }) {
  const match = value.match(NUMBER);
  const target = match ? Number(match[0].replace(/,/g, "")) : NaN;
  // Start at zero (same format) so the first paint doesn't flash the final value before counting.
  const [shown, setShown] = useState(() => (match ? value.replace(NUMBER, match[0].includes(".") ? `0.${"0".repeat(match[0].split(".")[1].length)}` : "0") : value));
  const from = useRef(0);

  useEffect(() => {
    if (!match || !Number.isFinite(target) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    const decimals = match[0].includes(".") ? match[0].split(".")[1].length : 0;
    const grouped = match[0].includes(",");
    const format = (n: number) => {
      const fixed = n.toFixed(decimals);
      return grouped ? Number(fixed).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : fixed;
    };
    const start = performance.now();
    const begin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min((now - start) / ms, 1);
      const eased = 1 - (1 - t) ** 3;
      setShown(value.replace(NUMBER, format(begin + (target - begin) * eased)));
      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = target;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return <>{shown}</>;
}
