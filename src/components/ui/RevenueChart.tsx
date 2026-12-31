"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { formatMonth } from "@/lib/dates";
import { money } from "@/lib/format";

export type MonthPoint = { month: string; revenue: number };

// Drawn at its real pixel size (measured), so labels stay readable however wide or short the card is.
const L = 46, T = 26;

/** A round step giving about four gridlines. */
function niceStep(span: number) {
  const raw = Math.max(span, 1) / 4;
  const unit = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].find((m) => m * unit >= raw)! * unit;
}
const short = (n: number) => `$${n >= 1000 ? `${n / 1000}K` : n}`;

export default function RevenueChart({ data }: { data: MonthPoint[] }) {
  const [active, setActive] = useState(data.length - 1);
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 640, h: 236 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width < 50 || r.height < 50) return;
      setSize((s) => (Math.abs(s.w - r.width) < 1 && Math.abs(s.h - r.height) < 1 ? s : { w: Math.round(r.width), h: Math.round(r.height) }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const W = size.w, H = Math.max(size.h, 110), R = W - 8, B = H - 26;
  const top = Math.max(...data.map((d) => d.revenue), 1);
  const step = niceStep(top);
  const hi = Math.ceil(top / step) * step;
  const ticks = Array.from({ length: Math.round(hi / step) + 1 }, (_, i) => i * step);
  const y = (v: number) => B - (v / hi) * (B - T);
  const group = (R - L) / data.length;
  const cx = (i: number) => L + group * i + group / 2;
  const BAR = Math.round(Math.min(46, group * 0.46));
  const d = data[active];

  return (
    <svg ref={ref} className="rc" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Net revenue by month. ${data.map((m) => `${formatMonth(m.month)}: ${money(m.revenue)}`).join("; ")}`}>
      <rect className="rc-highlight" x={0} y={T} width={Math.max(group - 8, 1)} height={B - T} rx={4} style={{ transform: `translateX(${cx(active) - group / 2 + 4}px)` }} />
      {ticks.map((t) => (
        <g key={t}>
          <line className="rc-grid" x1={L} x2={R} y1={y(t)} y2={y(t)} />
          <text className="rc-axis" x={L - 8} y={y(t) + 4} textAnchor="end">{short(t)}</text>
        </g>
      ))}
      {data.map((m, i) => (
        <g key={m.month}>
          <rect className="rc-bar rc-bar-a" x={cx(i) - BAR / 2} y={y(m.revenue)} width={BAR} height={B - y(m.revenue)} rx={4} style={{ animationDelay: `${i * 60}ms` }} />
          {/* Narrow screens drop the year so the labels don't touch. */}
          <text className="rc-axis" x={cx(i)} y={B + 18} textAnchor="middle">{group < 62 ? formatMonth(m.month).slice(0, 3) : formatMonth(m.month)}</text>
        </g>
      ))}
      <text className="rc-val" x={Math.min(Math.max(cx(active), L + 30), R - 34)} y={Math.max(y(d.revenue) - 8, 14)} textAnchor="middle">{money(d.revenue)}</text>
      {data.map((m, i) => (
        <rect key={m.month} x={L + group * i} y={T} width={group} height={B - T + 24} fill="transparent" onMouseEnter={() => setActive(i)} onClick={() => setActive(i)} />
      ))}
    </svg>
  );
}
