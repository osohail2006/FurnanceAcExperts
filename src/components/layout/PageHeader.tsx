import Link from "next/link";
import type { ReactNode } from "react";
import BackButton from "@/components/layout/BackButton";

type Crumb = { label: string; href?: string };
type Props = {
  /** Small label above the title; entry pages use `crumbs` (e.g. Jobs / New job) instead. */
  eyebrow?: string;
  crumbs?: Crumb[];
  /** Back button before the eyebrow or crumbs. Pages with crumbs get one to the nearest linked crumb by default. */
  back?: { href: string; label: string };
  title: string;
  subtitle: string;
  action?: { label: string; href: string };
  children?: ReactNode;
};
export default function PageHeader({ eyebrow, crumbs, back, title, subtitle, action, children }: Props) {
  const parent = crumbs?.filter((c) => c.href).pop();
  const backTo = back ?? (parent?.href ? { href: parent.href, label: parent.label } : undefined);
  return (
    <div className="hd">
      <div>
        <div className="hd-top">
          {backTo && <BackButton href={backTo.href} label={backTo.label} iconOnly={!!crumbs} />}
          {crumbs ? (
            <nav className="crumbs" aria-label="Breadcrumb">
              {crumbs.map((c, i) => (
                <span key={c.label}>
                  {i > 0 && <i aria-hidden="true">/</i>}
                  {c.href ? <Link href={c.href}>{c.label}</Link> : <b aria-current="page">{c.label}</b>}
                </span>
              ))}
            </nav>
          ) : eyebrow && <div className="eb">{eyebrow}</div>}
        </div>
        <h1>{title}</h1>
        <p className="sub">{subtitle}</p>
      </div>
      <div className="hd-actions">
        {children}
        {action && <Link className="btn" href={action.href}>{action.label}</Link>}
      </div>
    </div>
  );
}
