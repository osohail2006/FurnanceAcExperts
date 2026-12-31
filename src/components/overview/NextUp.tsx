import Link from "next/link";
import NavIcon from "@/components/layout/NavIcon";
import { nextUp } from "@/server/data/next";

/** "Do next": calls to return, jobs to invoice, people to remind, each with its one button. */
export default async function NextUp({ today, withMoney }: { today: string; withMoney: boolean }) {
  const { items, more } = await nextUp(today, withMoney);
  return (
    <div className="cd nextup">
      <div className="cd-head"><h3>Do next</h3><span className="sub small">{items.length ? "Most urgent first" : "All caught up"}{more ? ` · ${more} more after these` : ""}</span></div>
      <ul>
        {items.map((i) => (
          <li key={i.key}>
            <span className={`tint t-${i.tint}`}><NavIcon href={i.icon} /></span>
            <Link href={i.href}><b>{i.title}</b><small>{i.sub}</small></Link>
            {i.act.out ? <a className="btn sm ghost" href={i.act.href} {...(i.act.href.startsWith("http") && { target: "_blank", rel: "noreferrer" })}>{i.act.label}</a> : <Link className="btn sm ghost" href={i.act.href}>{i.act.label}</Link>}
          </li>
        ))}
      </ul>
      {!items.length && <p className="all-clear"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9" /></svg>No calls to return and nothing left to send.</p>}
    </div>
  );
}
