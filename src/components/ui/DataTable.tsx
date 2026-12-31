import type { ReactNode } from "react";
import RowExpand from "@/components/ui/RowExpand";

/**
 * Give a column `sort` to make it sortable inside RecordsTable.
 * `card` places it when there is no room for a table and each row becomes a card: "title" and "side" are the top line,
 * "sub" and "side2" the lines under it. Columns without it wait behind the card's Details button. If no column has it,
 * the first is the title and the rest are all shown.
 */
export type Column<T> = {
  header: string; cell: (row: T) => ReactNode; sort?: (row: T) => string | number; num?: boolean; className?: string;
  card?: "title" | "side" | "sub" | "side2";
};
export type Sort = { header: string; desc: boolean };
type Props<T> = {
  columns: Column<T>[];
  rows: T[];
  empty?: string;
  sort?: Sort | null;
  onSort?: (header: string) => void;
  rowClass?: (row: T) => string | undefined;
  /** Clicks on links, buttons and fields inside the row are left to them. */
  onRowClick?: (row: T, e: React.MouseEvent) => void;
  onRowHover?: (row: T) => void;
  className?: string;
};

const idOf = (row: unknown, i: number) => (row as { id?: string }).id ?? i;

export default function DataTable<T>({ columns, rows, empty = "Nothing here yet.", sort, onSort, rowClass, onRowClick, onRowHover, className = "" }: Props<T>) {
  const placed = columns.some((c) => c.card);
  const cls = (c: Column<T>, i: number) =>
    [c.num && "num", c.className, c.className !== "arrow-cell" && `c-${c.card ?? (placed ? "more" : i ? "row" : "title")}`].filter(Boolean).join(" ") || undefined;
  const expands = placed && columns.some((c) => !c.card && c.className !== "arrow-cell" && c.className !== "table-only");
  const click = (r: T, e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("a,button,input,select,textarea,label")) return;
    if (window.getSelection()?.toString()) return; // selecting text to copy, not opening
    onRowClick?.(r, e);
  };
  return (
    <div className={`tw ${className}`}>
      <table className={className || undefined}>
        <thead>
          <tr>
            {columns.map((c, i) => {
              const active = sort?.header === c.header;
              return (
                <th key={c.header} className={cls(c, i)} aria-sort={active ? (sort.desc ? "descending" : "ascending") : undefined}>
                  {c.sort && onSort ? (
                    <button type="button" className="th-sort" onClick={() => onSort(c.header)}>
                      {c.header} <span aria-hidden="true">{active ? (sort.desc ? "↓" : "↑") : "↕"}</span>
                    </button>
                  ) : c.header}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={idOf(r, i)} className={rowClass?.(r)} onClick={onRowClick ? (e) => click(r, e) : undefined} onMouseEnter={onRowHover ? () => onRowHover(r) : undefined}>
              {columns.map((c, n) => <td key={c.header} className={cls(c, n)} data-label={c.header}>{c.cell(r)}</td>)}
              {expands && <td className="x-cell"><RowExpand /></td>}
            </tr>
          ))}
          {rows.length === 0 && <tr className="none"><td className="empty" colSpan={columns.length}>{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
