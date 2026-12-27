import { useId } from "react";

/**
 * The Furnace & AC Experts mark, drawn as SVG + live text (sharp at any size, no white box).
 * Blue swoosh = cooling, red flame = heating, after the client's logo. The flame flickers softly;
 * on hover the mark tilts and a shine sweeps across the name.
 * tone "dark" sits on the dark sidebar, "light" on white (login).
 */
export default function Logo({ tone = "dark", tagline = false, size = "sm" }: { tone?: "dark" | "light"; tagline?: boolean; size?: "sm" | "lg" }) {
  const id = useId().replace(/:/g, "");
  return (
    <span className={`logo logo-${tone} logo-${size}`}>
      <svg className="logo-mark" viewBox="0 0 40 48" aria-hidden="true">
        <defs>
          <linearGradient id={`cool${id}`} x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0" stopColor="#5fb0ff" />
            <stop offset="1" stopColor="#1d5fc4" />
          </linearGradient>
          <linearGradient id={`heat${id}`} x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0" stopColor="#ff9a3c" />
            <stop offset="0.55" stopColor="#f04a2f" />
            <stop offset="1" stopColor="#c8221c" />
          </linearGradient>
        </defs>
        <path className="logo-cool" fill={`url(#cool${id})`} d="M21 1.5C11.5 10.5 3.5 19.8 3.5 30.2 3.5 39.6 11 46.5 20.4 46.5c-6.6-3.2-10.7-9.3-10.7-16.4 0-9.5 4.6-18.6 11.3-28.6Z" />
        <g className="logo-flame">
          <path fill={`url(#heat${id})`} d="M23.6 10.5c.8 7.6 10.9 12.2 10.9 22.1 0 8.4-6 13.6-13.6 13.9 4.4-3.1 6.4-7.4 5.2-12.6-1.1 3.4-3.6 5.6-6.6 6.7 2.4-5.6-.4-10.1 1.8-16.4 1.4-4.2 2.5-8.7 2.3-13.7Z" />
          <path className="logo-core" d="M24.6 30.4c.2 3.7-1.6 6.6-3.9 8.7 3.6-.1 6.8-2.5 6.9-6.6.1-2.2-.9-3.8-1.6-5.3-.2 1.3-.6 2.3-1.4 3.2Z" />
        </g>
      </svg>
      <span className="logo-words">
        <span className="logo-name">Furnace <em>&amp;</em> AC</span>
        <span className="logo-experts">Experts</span>
        {tagline && <span className="logo-tag">Heating · Cooling · Generator</span>}
      </span>
    </span>
  );
}
