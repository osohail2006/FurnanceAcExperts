"use client";
import Link from "next/link";
import RecordsTable from "@/components/ui/RecordsTable";
import StatusPill from "@/components/ui/StatusPill";
import type { Column } from "@/components/ui/DataTable";
import { formatShortDate } from "@/lib/dates";
import { money } from "@/lib/format";
import { UNIT_STATUSES } from "@/types";

export type UnitRow = {
  id: string; date: string | null; invoiceNo: string; po: string; model: string; serial: string; customerAddress: string;
  date2: string | null; installationDate: string | null; notes: string; warrantyRegistration: string;
  status: string; warranty: "Registered" | "Not registered" | "In stock";
  /** Admin only; absent for data entry. */
  money?: { tradeIn: number | null; coolCash: number | null };
};

const day = (d: string | null) => (d ? formatShortDate(d) : "—");
const amount = (n: number | null | undefined) => (n === null || n === undefined ? "—" : money(n));
const dash = (s: string) => s || "—";

/** One row per unit, columns as in the client's sheet. */
export default function InventoryView({ units, canEdit, initialStatus, initialWarranty }: { units: UnitRow[]; canEdit: boolean; initialStatus?: string; initialWarranty?: string }) {
  const finance = units.some((u) => u.money);
  const columns: Column<UnitRow>[] = [
    { header: "Date", card: "side2", cell: (u) => day(u.date), sort: (u) => u.date ?? "" },
    { header: "Invoice No", cell: (u) => dash(u.invoiceNo), sort: (u) => u.invoiceNo },
    { header: "PO", cell: (u) => dash(u.po), sort: (u) => u.po },
    { header: "Model #", card: "title", cell: (u) => <b>{dash(u.model)}</b>, sort: (u) => u.model },
    { header: "Serial #", card: "sub", cell: (u) => (canEdit ? <Link className="link mono" href={`/inventory/${u.id}`}>{dash(u.serial)}</Link> : <span className="mono">{dash(u.serial)}</span>), sort: (u) => u.serial },
    { header: "Customer address", cell: (u) => <span className="clamp" title={u.customerAddress}>{dash(u.customerAddress)}</span>, sort: (u) => u.customerAddress },
    { header: "Date (2)", cell: (u) => day(u.date2), sort: (u) => u.date2 ?? "" },
    { header: "Installation date", cell: (u) => day(u.installationDate), sort: (u) => u.installationDate ?? "" },
    { header: "Notes", cell: (u) => <span className="clamp" title={u.notes}>{dash(u.notes)}</span> },
    ...(finance
      ? [
          { header: "Trade in allowance", cell: (u: UnitRow) => amount(u.money?.tradeIn), sort: (u: UnitRow) => u.money?.tradeIn ?? -1, num: true },
          { header: "Cool Cash", cell: (u: UnitRow) => amount(u.money?.coolCash), sort: (u: UnitRow) => u.money?.coolCash ?? -1, num: true },
        ]
      : []),
    { header: "Warranty registration", cell: (u) => (u.warranty === "Not registered" ? <span className="warn">{u.warrantyRegistration || "Not registered"}</span> : dash(u.warrantyRegistration)), sort: (u) => u.warrantyRegistration },
    { header: "Status", card: "side", cell: (u) => <StatusPill status={u.status} />, sort: (u) => u.status },
  ];
  return (
    <RecordsTable
      rows={units}
      tableClass="sheet"
      search={(u) => `${u.model} ${u.serial} ${u.invoiceNo} ${u.po} ${u.customerAddress} ${u.notes} ${u.warrantyRegistration}`}
      placeholder="Search model, serial, PO…"
      noun={["unit", "units"]}
      pills={{ options: UNIT_STATUSES, value: (u) => u.status, initial: initialStatus && (UNIT_STATUSES as readonly string[]).includes(initialStatus) ? initialStatus : undefined }}
      selects={[
        { label: "Model #", value: (u) => u.model || "—" },
        { label: "Warranty", value: (u) => u.warranty, initial: initialWarranty },
      ]}
      initialSort={{ header: "Date", desc: true }}
      rowHref={canEdit ? (u) => `/inventory/${u.id}` : undefined}
      columns={columns}
    />
  );
}
