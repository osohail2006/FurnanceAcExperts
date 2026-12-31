import Link from "next/link";

type Props = { data: { calls: number; landed: number; lost: number; open: number; rate: number | null } };

/** Landing rate, one bar split by outcome, and a line per outcome that opens the matching list. */
export default function CallOutcomes({ data }: Props) {
  const rows = [
    { label: "Landed as jobs", n: data.landed, tone: "s-good", href: "/leads?status=Landed" },
    { label: "Not landed", n: data.lost, tone: "s-bad", href: "/not-landed" },
    { label: "Still open", n: data.open, tone: "s-open", href: "/leads" },
  ];
  return (
    <div className="outcomes">
      <p className="oc-rate"><b>{data.rate === null ? "—" : `${data.rate}%`}</b><span>{data.rate === null ? "No calls decided in this period yet" : "of the decided calls became jobs"}</span></p>
      <span className="split tall" aria-hidden="true">{rows.filter((r) => r.n).map((r) => <i key={r.label} className={r.tone} style={{ flexGrow: r.n }} title={`${r.n} ${r.label.toLowerCase()}`} />)}</span>
      <div className="oc-rows">
        {rows.map((r) => (
          <Link key={r.label} href={r.href} className="oc-row"><i className={`sw ${r.tone}`} /><span>{r.label}</span><b>{r.n}</b></Link>
        ))}
      </div>
    </div>
  );
}
