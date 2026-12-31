"use client";
import Link from "next/link";
import { useState } from "react";
import RecordsTable from "@/components/ui/RecordsTable";
import RowArrow from "@/components/ui/RowArrow";
import StatusPill from "@/components/ui/StatusPill";
import TrackRecent from "@/components/ui/TrackRecent";
import { formatDate } from "@/lib/dates";
import { money, plural } from "@/lib/format";
import type { Customer } from "@/types";

export type CustomerRow = Customer & {
  history: { id: string; service: string; date: string; technician: string; charge: number; status: string }[];
  /** Units this customer has under warranty. */
  units: { id: string; name: string; until: string; status: string }[];
  /** Admin only; absent for data entry. */
  billing?: { billed: number; balance: number; invoices: { id: string; date: string; total: number; status: string }[] };
};

const day = (d: string | null) => (d ? formatDate(d) : "—");

/** Columns follow the client's sheet: Name, Sale date, Installation date, Description, Lead Source, Ph, Address, Email ID. */
export default function CustomersView({ customers, initialId }: { customers: CustomerRow[]; initialId?: string }) {
  const [selectedId, setSelectedId] = useState<string | null>(initialId ?? null);
  const c = customers.find((x) => x.id === selectedId);

  return (
    <div className={`cust-grid${c ? " open" : ""}`}>
      <div className="cd">
        <RecordsTable
          rows={customers}
          search={(x) => `${x.name} ${x.phone} ${x.email} ${x.address} ${x.description} ${x.leadSource}`}
          placeholder="Search name, phone or address"
          noun={["customer", "customers"]}
          selects={[{ label: "Lead Source", value: (x) => x.leadSource || "—" }]}
          initialSort={{ header: "Sale date", desc: true }}
          rowClass={(x) => (x.id === selectedId ? "cust-row on" : "cust-row")}
          onRowClick={(x) => setSelectedId((id) => (id === x.id ? null : x.id))}
          columns={[
            { header: "Name", card: "title", cell: (x) => <button type="button" className="row-btn" aria-expanded={x.id === selectedId}>{x.name}</button>, sort: (x) => x.name },
            { header: "Sale date", card: "side", cell: (x) => day(x.saleDate), sort: (x) => x.saleDate ?? "" },
            { header: "Installation date", cell: (x) => day(x.installationDate), sort: (x) => x.installationDate ?? "" },
            { header: "Description", card: "sub", cell: (x) => <span className="clip" title={x.description}>{x.description || "—"}</span>, sort: (x) => x.description },
            { header: "Lead Source", cell: (x) => x.leadSource || "—", sort: (x) => x.leadSource },
            { header: "Ph", card: "side2", cell: (x) => x.phone || "—" },
            { header: "Address", cell: (x) => <span className="clip" title={x.address}>{x.address || "—"}</span>, sort: (x) => x.address },
            { header: "Email ID", cell: (x) => x.email || "—", sort: (x) => x.email },
            { header: "", className: "arrow-cell", cell: (x) => <RowArrow on={x.id === selectedId} /> },
          ]}
        />
      </div>

      {c && (
        <div className="cd cust-detail" key={c.id}>
          <TrackRecent href={`/customers?id=${c.id}`} label={c.name} sub={c.phone || c.address || undefined} kind="customer" />
          <div className="cust-detail-head">
            <div className="eyebrow-small">CUSTOMER DETAILS</div>
            <button type="button" className="x-btn" aria-label="Close details" onClick={() => setSelectedId(null)}>×</button>
          </div>
          <h3 className="cust-name">{c.name}</h3>
          <div className="btn-row">
            <Link className="btn sm" href={`/jobs/new?customer=${c.id}`}>+ New job</Link>
            <Link className="btn sm ghost" href={`/appointments/new?customer=${c.id}`}>Book appointment</Link>
            <Link className="btn sm ghost" href={`/customers/${c.id}/edit`}>Edit</Link>
          </div>
          <div className="d-row"><span>Sale date</span><b>{day(c.saleDate)}</b></div>
          <div className="d-row"><span>Installation date</span><b>{day(c.installationDate)}</b></div>
          <div className="d-row"><span>Description</span><b>{c.description || "—"}</b></div>
          <div className="d-row"><span>Lead Source</span><b>{c.leadSource || "—"}</b></div>
          <div className="d-row"><span>Ph</span><b>{c.phone ? <a className="link" href={`tel:${c.phone}`}>{c.phone}</a> : "—"}</b></div>
          <div className="d-row"><span>Address</span><b>{c.address || "—"}</b></div>
          <div className="d-row"><span>Email ID</span><b>{c.email ? <a className="link" href={`mailto:${c.email}`}>{c.email}</a> : "—"}</b></div>
          {c.billing && (
            <>
              <div className="d-row"><span>Total billed</span><b>{money(c.billing.billed)}</b></div>
              <div className="d-row"><span>Remaining dues</span><b className={c.billing.balance ? "bad" : "good"}>{money(c.billing.balance)}</b></div>
            </>
          )}

          {c.units.length > 0 && (
            <>
              <h3 className="cust-sec">Under warranty</h3>
              {c.units.map((u) => (
                <div className="d-row" key={u.id}>
                  <span><Link className="link" href={`/maintenance/${u.id}`}>{u.name}</Link><br />until {formatDate(u.until)}</span>
                  <StatusPill status={u.status} />
                </div>
              ))}
            </>
          )}

          <h3 className="cust-sec">Service history · {plural(c.history.length, "job")}</h3>
          <ul className="hist">
            {c.history.map((h) => (
              <li key={h.id}>
                <Link href={`/jobs/${h.id}`}><b>{h.service}</b></Link>
                <span>{formatDate(h.date)} · {h.technician} · {money(h.charge)}{h.status !== "Completed" && ` · ${h.status}`}</span>
              </li>
            ))}
          </ul>
          {c.history.length === 0 && <p className="sub small">No services recorded yet.</p>}

          {c.billing && c.billing.invoices.length > 0 && (
            <>
              <h3 className="cust-sec">Invoices</h3>
              {c.billing.invoices.map((i) => (
                <div className="d-row" key={i.id}>
                  <span><Link className="link" href={`/invoices/${i.id}`}>{i.id}</Link> · {formatDate(i.date)}</span>
                  <span className="d-end"><b>{money(i.total)}</b><StatusPill status={i.status} /></span>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
