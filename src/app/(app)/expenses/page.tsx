import { removeExpense } from "@/actions/expenses";
import ActionForm from "@/components/forms/ActionForm";
import PageHeader from "@/components/layout/PageHeader";
import DataTable from "@/components/ui/DataTable";
import KpiCard from "@/components/ui/KpiCard";
import { formatDate, formatMonth, monthEnd, monthStart, today as getToday } from "@/lib/dates";
import { money, plural } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { listExpenses } from "@/server/data/expenses";
import { periodSummary } from "@/server/data/reports";

export default async function ExpensesPage() {
  await requirePage("finance");
  const today = getToday();
  const [expenses, month] = await Promise.all([listExpenses(), periodSummary(monthStart(today), monthEnd(today))]);
  const rows = [...expenses].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <PageHeader eyebrow="MONEY OUT" title="Expenses" subtitle="Wages, rent, fuel and other running costs." action={{ label: "+ New expense", href: "/expenses/new" }} />
      <div className="kp">
        <KpiCard label={`Running costs, ${formatMonth(today)}`} value={money(month.running)} note="Recorded on this page" />
        <KpiCard label="Cost of equipment sold" value={money(month.equipmentCost)} note="Added automatically from invoices" />
        <KpiCard white label="Total expenses" value={money(month.expenses)} note="Used on the overview" />
      </div>
      <div className="cd">
        <h3>{plural(rows.length, "expense")}</h3>
        <DataTable rows={rows} columns={[
          { header: "Date", cell: (e) => formatDate(e.date) },
          { header: "Category", cell: (e) => e.category },
          { header: "Description", cell: (e) => <b>{e.description}</b> },
          { header: "Amount", cell: (e) => money(e.amount), num: true },
          { header: "Action", cell: (e) => <ActionForm key={e.id} action={removeExpense} submit="Delete" className="inline" buttonClass="link-btn" hidden={{ id: e.id }} confirm={`Delete "${e.description}" (${money(e.amount)})?`} /> },
        ]} />
      </div>
    </>
  );
}
