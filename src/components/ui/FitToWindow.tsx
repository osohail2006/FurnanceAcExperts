"use client";
import { useLayoutEffect, useRef } from "react";

/**
 * A block whose height is whatever is left of the window below its top edge (kept between `min` and `max`),
 * so the overview charts end at the bottom of the screen instead of being cut off. It re-measures when the
 * window is resized or anything above it changes height (e.g. the KPI boxes opening). CSS gives a first guess
 * before this runs, and below 1101px wide the CSS ignores the value and lets the block size itself.
 */
export default function FitToWindow({ className, min = 260, max = 560, gap = 22, children }: { className?: string; min?: number; max?: number; gap?: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const top = el.getBoundingClientRect().top + window.scrollY;
        const h = Math.round(Math.min(max, Math.max(min, window.innerHeight - top - gap)));
        el.style.setProperty("--fit-h", `${h}px`);
      });
    };
    fit();
    const watch = new ResizeObserver(fit);
    if (el.parentElement) watch.observe(el.parentElement);
    window.addEventListener("resize", fit);
    return () => { cancelAnimationFrame(frame); watch.disconnect(); window.removeEventListener("resize", fit); };
  }, [min, max, gap]);
  return <div ref={ref} className={className}>{children}</div>;
}
