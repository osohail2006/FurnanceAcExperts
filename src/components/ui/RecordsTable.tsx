"use client";
import { useDeferredValue, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import RowArrow from "@/components/ui/RowArrow";
import DataTable, { type Column, type Sort } from "@/components/ui/DataTable";

type Props<T> = {
  rows: T[];
  columns: Column<T>[];
  search: (row: T) => string;
  placeholder: string;
  /** Buttons above the table, one per option plus "All". */
  pills?: { options: readonly string[]; value: (row: T) => string; initial?: string };
  /** Extra dropdown filters; options come from the rows. */
  selects?: { label: string; value: (row: T) => string; initial?: string }[];
  initialSort?: Sort;
  rowClass?: (row: T) => string | undefined;
  onRowClick?: (row: T) => void;
  /** Page a row opens: the whole row becomes clickable and ends in an arrow. Return null for rows that open nothing. */
  rowHref?: (row: T) => string | null | undefined;
  /** "wide" keeps cells on one line and lets the table scroll sideways (for sheets with many columns). */
  tableClass?: string;
  /** Shows a count chip after the filters, e.g. ["customer", "customers"] gives "7 customers" or "3 of 7 customers". */
  noun?: [string, string];
};

/** Searchable, filterable, sortable table used by every list page. */
export default function RecordsTable<T>({ rows, columns, search, placeholder, pills, selects = [], initialSort, rowClass, onRowClick, rowHref, tableClass, noun }: Props<T>) {
  const router = useRouter();
  const opens = rowHref
    ? {
        columns: [...columns, { header: "\u200b", className: "arrow-cell", cell: (r: T) => (rowHref(r) ? <RowArrow /> : null) }],
        rowClass: (r: T) => [rowClass?.(r), rowHref(r) && "open-row"].filter(Boolean).join(" ") || undefined,
        onRowClick: (r: T, e: React.MouseEvent) => {
          const href = rowHref(r);
          if (!href) return;
          if (e.ctrlKey || e.metaKey) window.open(href, "_blank");
          else router.push(href);
        },
        onRowHover: (r: T) => { const href = rowHref(r); if (href) router.prefetch(href); },
      }
    : null;
  const [query, setQuery] = useState("");
  const [pill, setPill] = useState(pills?.initial ?? "All");
  const [chosen, setChosen] = useState<Record<string, string>>(() => Object.fromEntries(selects.filter((s) => s.initial).map((s) => [s.label, s.initial!])));
  const [sort, setSort] = useState<Sort | null>(initialSort ?? null);

  const deferredQuery = useDeferredValue(query);
  const q = deferredQuery.trim().toLowerCase();
  const shown = useMemo(() => {
    const list = rows.filter(
      (r) =>
        (!pills || pill === "All" || pills.value(r) === pill) &&
        selects.every((s) => !chosen[s.label] || s.value(r) === chosen[s.label]) &&
        (!q || search(r).toLowerCase().includes(q)),
    );
    const by = sort && columns.find((c) => c.header === sort.header)?.sort;
    if (by) {
      list.sort((a, b) => {
        const x = by(a), y = by(b);
        const order = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
        return sort.desc ? -order : order;
      });
    }
    return list;
  }, [rows, pill, chosen, q, selects, columns, sort, pills, search]);
  const options = useMemo(() => selects.map((s) => Array.from(new Set(rows.map(s.value))).sort()), [rows, selects]);

  return (
    <>
      <div className="cust-tools">
        <input className="cust-search" type="search" aria-label={placeholder} placeholder={placeholder} value={query} onChange={(e) => setQuery(e.target.value)} />
        {pills && ["All", ...pills.options].map((p) => (
          <button key={p} type="button" aria-pressed={pill === p} className={`cust-pill${pill === p ? " on" : ""}`} onClick={() => setPill(p)}>
            {p === "All" ? `All ${rows.length}` : p}
          </button>
        ))}
        {selects.map((s, i) => (
          <select key={s.label} className="cust-pill" aria-label={s.label} value={chosen[s.label] ?? ""} onChange={(e) => setChosen({ ...chosen, [s.label]: e.target.value })}>
            <option value="">{s.label}: all</option>
            {options[i].map((o) => <option key={o}>{o}</option>)}
          </select>
        ))}
        {noun && (
          <span className="count-chip" aria-live="polite">
            <b key={shown.length}>{shown.length === rows.length ? rows.length : `${shown.length} of ${rows.length}`}</b> {rows.length === 1 ? noun[0] : noun[1]}
          </span>
        )}
      </div>
      <DataTable
        rows={shown}
        columns={opens?.columns ?? columns}
        sort={sort}
        onSort={(header) => setSort((s) => ({ header, desc: s?.header === header ? !s.desc : false }))}
        rowClass={opens?.rowClass ?? rowClass}
        onRowClick={opens?.onRowClick ?? onRowClick}
        onRowHover={opens?.onRowHover}
        className={tableClass}
        empty={rows.length ? "Nothing matches your search." : "Nothing here yet."}
      />
      <p className="sub small table-foot">Showing {shown.length} of {rows.length}</p>
    </>
  );
}
