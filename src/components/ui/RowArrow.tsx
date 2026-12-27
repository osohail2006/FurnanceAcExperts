/** The chevron at the end of a clickable row: shows the row opens. `on` = its detail is open (turns and fills). */
export default function RowArrow({ on }: { on?: boolean }) {
  return (
    <span className={`row-arrow${on ? " on" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6" /></svg>
    </span>
  );
}
