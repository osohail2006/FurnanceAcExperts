/**
 * A slow, looping fan with drifting air and tiny snow / ember specks: the app's calm "something is happening" scene.
 * calm = idle, slow = waiting on a slow connection, offline = winding down and grey, error = a stuck, wobbling fan,
 * lost = page not found. Pure SVG + CSS (see .fan-scene in globals.css); it costs nothing to load.
 */
export type Mood = "calm" | "slow" | "offline" | "error" | "lost";

const BLADE = "M100 100c-3-15 1-36 15-46 9 13 6 34-15 46Z";
const SPECKS: [number, number, "cool" | "warm"][] = [
  [58, 150, "cool"], [76, 162, "warm"], [96, 156, "cool"], [118, 166, "warm"], [138, 152, "cool"], [150, 160, "warm"], [86, 170, "warm"], [128, 172, "cool"],
];

export default function FanScene({ mood = "calm", size = 180 }: { mood?: Mood; size?: number }) {
  return (
    <div className={`fan-scene ${mood}`} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 200 200">
        <defs>
          <radialGradient id="fs-glow">
            <stop offset="0" stopColor="var(--fs-glow)" stopOpacity=".55" />
            <stop offset="1" stopColor="var(--fs-glow)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle className="fs-glow" cx="100" cy="100" r="92" fill="url(#fs-glow)" />
        <path className="fs-air a1" d="M18 74c26-16 44 10 70-4" />
        <path className="fs-air a2" d="M112 136c24 10 44-14 72 0" />
        <path className="fs-air a3" d="M24 128c18 8 30-6 46 2" />
        <circle className="fs-ring" cx="100" cy="100" r="58" />
        <g className="fs-blades">
          <path d={BLADE} />
          <path d={BLADE} transform="rotate(120 100 100)" />
          <path d={BLADE} transform="rotate(240 100 100)" />
        </g>
        <circle className="fs-hub" cx="100" cy="100" r="9" />
        {SPECKS.map(([x, y, kind], i) => (
          <circle key={i} className={`fs-speck ${kind}`} cx={x} cy={y} r={i % 3 ? 2.2 : 3} style={{ animationDelay: `${i * 0.55}s` }} />
        ))}
      </svg>
    </div>
  );
}
