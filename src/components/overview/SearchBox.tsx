"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { readRecent, type Recent } from "@/components/ui/TrackRecent";

const ICONS: Record<Recent["kind"], string> = {
  customer: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0",
  job: "M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6Z",
  invoice: "M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9 8h6M9 12h6",
  unit: "M12 3 4 7.5v9L12 21l8-4.5v-9L12 3ZM4 7.5 12 12l8-4.5M12 12v9",
  lead: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2",
};
const KIND_LABEL: Record<Recent["kind"], string> = { customer: "Customer", job: "Job", invoice: "Invoice", unit: "Unit", lead: "Call" };

/** Search box in the top bar. Ctrl+K focuses it; while empty it offers the records viewed most recently. */
export default function SearchBox({ defaultValue }: { defaultValue?: string }) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [active, setActive] = useState(-1);
  const [value, setValue] = useState(defaultValue ?? "");

  const [keys, setKeys] = useState(false);
  useEffect(() => setKeys(window.matchMedia("(hover: hover) and (min-width: 901px)").matches), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const showRecent = open && !value.trim() && recent.length > 0;
  const go = (r: Recent) => {
    setOpen(false);
    router.push(r.href);
  };

  return (
    <form action="/search" role="search" className="search-wrap" onSubmit={() => setOpen(false)}>
      <input
        ref={ref}
        className="search"
        type="search"
        name="q"
        aria-label="Search everything"
        placeholder={keys ? "Search anything…  Ctrl K" : "Search anything…"}
        autoComplete="off"
        value={value}
        aria-expanded={showRecent}
        aria-controls="recent-list"
        onChange={(e) => setValue(e.target.value)}
        onFocus={() => {
          setRecent(readRecent());
          setActive(-1);
          setOpen(true);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (!showRecent) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => (i + (e.key === "ArrowDown" ? 1 : recent.length - 1)) % recent.length);
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            go(recent[active]);
          } else if (e.key === "Escape") setOpen(false);
        }}
      />
      {showRecent && (
        <div className="recent" id="recent-list" role="listbox" aria-label="Recently viewed">
          <p className="recent-head">Recently viewed</p>
          {recent.map((r, i) => (
            <button
              type="button"
              role="option"
              aria-selected={i === active}
              key={r.href}
              className={`recent-item${i === active ? " on" : ""}`}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => go(r)}
              style={{ animationDelay: `${i * 25}ms` }}
            >
              <span className={`recent-ico k-${r.kind}`} aria-hidden="true"><svg viewBox="0 0 24 24"><path d={ICONS[r.kind]} /></svg></span>
              <span className="recent-text"><b>{r.label}</b>{r.sub && <small>{r.sub}</small>}</span>
              <span className="recent-kind">{KIND_LABEL[r.kind]}</span>
            </button>
          ))}
        </div>
      )}
    </form>
  );
}
