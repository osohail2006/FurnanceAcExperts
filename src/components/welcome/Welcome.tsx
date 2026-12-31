"use client";
import { useEffect, useRef, useState } from "react";
import Climate from "@/components/welcome/Climate";

const HOLD_MS = 2700, DOORS_MS = 750;
const FROM = 12, TO = 21;
const TICKS = Array.from({ length: 41 }, (_, i) => i);

/**
 * The opening after signing in: a furnace-warm half and an AC-cool half, a thermostat that turns up to a comfortable 21°,
 * a greeting by name, then the halves slide apart like doors and the overview is there. A click or key skips it.
 * Shown once per login (the login action sets the `welcome` cookie, this removes it).
 */
export default function Welcome({ show }: { show: Opening | null }) {
  // Kept from the first moment: the page refreshing behind it must not cut the opening short.
  const [opening, setOpening] = useState(show);
  useEffect(() => { if (show) setOpening(show); }, [show]);
  return opening && <Play {...opening} onDone={() => setOpening(null)} />;
}
export type Opening = { name: string; greeting: string; line: string };

function Play({ name, greeting, line, onDone }: Opening & { onDone: () => void }) {
  const [step, setStep] = useState<"on" | "open">("on");
  const [deg, setDeg] = useState(FROM);
  const skip = useRef(() => {});
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    document.cookie = "welcome=; Max-Age=0; path=/";
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers: number[] = [];
    const leave = () => {
      setStep((s) => (s === "on" ? "open" : s));
      timers.push(window.setTimeout(() => done.current(), still ? 150 : DOORS_MS));
    };
    skip.current = leave;
    if (still) setDeg(TO);
    else for (let d = FROM + 1; d <= TO; d++) timers.push(window.setTimeout(() => setDeg(d), 350 + (d - FROM) * 125));
    timers.push(window.setTimeout(leave, still ? 1600 : HOLD_MS));
    const onKey = () => leave();
    window.addEventListener("keydown", onKey);
    return () => { timers.forEach((t) => window.clearTimeout(t)); window.removeEventListener("keydown", onKey); };
  }, []);

  const share = (deg - FROM) / (TO - FROM);
  return (
    <div className={`wel ${step}`} role="status" onClick={() => skip.current()}>
      <div className="wel-door warm"><svg viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 120V70c12 14 20-8 28-24 6 18 16 14 22 2 4-10 2-22 8-32 6 26 24 28 26 52 6-4 10-12 10-20 12 16 20 22 28 18 8-4 8-16 14-24 4 20 14 26 24 24 10-3 12-12 16-20 4 16 12 24 24 24v50Z" /></svg></div>
      <div className="wel-door cool"><svg viewBox="0 0 200 200" aria-hidden="true"><path d="M-10 60c40-26 62 20 104-4s66 14 120-6M-10 100c40-26 62 20 104-4s66 14 120-6M-10 140c40-26 62 20 104-4s66 14 120-6" /></svg></div>
      <Climate />
      <div className="wel-mid">
        <div className="wel-dial">
          <svg viewBox="0 0 200 200" aria-hidden="true">
            {TICKS.map((i) => {
              const at = i / (TICKS.length - 1);
              return <line key={i} className={at <= share ? "lit" : undefined} x1="100" y1="10" x2="100" y2="24" transform={`rotate(${-135 + at * 270} 100 100)`} style={{ stroke: at <= share ? `hsl(${210 - at * 190} 95% 62%)` : undefined }} />;
            })}
            <circle cx="100" cy="100" r="66" />
            <g className="wel-hand" style={{ transform: `rotate(${-135 + share * 270}deg)` }}><circle cx="100" cy="44" r="5" /></g>
          </svg>
          <b>{deg}°</b>
          <small>{deg < TO ? "Warming up" : "Just right"}</small>
        </div>
        <p className="wel-hi">{greeting},</p>
        <p className="wel-name">{name}</p>
        <p className="wel-line">{line}</p>
      </div>
      <button type="button" className="wel-skip">Skip</button>
    </div>
  );
}
