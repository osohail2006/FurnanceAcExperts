/** Drifting embers (warm side) and snowflakes (cool side). Decoration only: CSS moves them, reduced motion hides them. */
const SPOTS: [number, number, number, number][] = [ // left %, size, seconds, delay
  [4, 5, 7, 0], [11, 3, 9, 2.1], [18, 6, 8, 4.2], [26, 4, 10, 1.2], [33, 3, 7.5, 5.4], [41, 5, 9.5, 3.1], [46, 3, 8.5, 6.3],
];
export default function Climate() {
  return (
    <div className="climate" aria-hidden="true">
      {SPOTS.map(([x, size, s, d]) => <i key={`e${x}`} className="ember" style={{ left: `${x}%`, width: size, height: size, animationDuration: `${s}s`, animationDelay: `-${d}s` }} />)}
      {SPOTS.map(([x, size, s, d]) => <i key={`f${x}`} className="flake" style={{ left: `${x + 51}%`, width: size, height: size, animationDuration: `${s + 2}s`, animationDelay: `-${d}s` }} />)}
    </div>
  );
}
