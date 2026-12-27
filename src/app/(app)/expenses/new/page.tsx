import ExpenseForm from "@/components/expenses/ExpenseForm";
import PageHeader from "@/components/layout/PageHeader";
import { monthEnd, monthStart, today as getToday } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { periodSummary } from "@/server/data/reports";

export default async function NewExpensePage() {
  await requirePage("finance");
  const today = getToday();
  const month = await periodSummary(monthStart(today), monthEnd(today));
  return (
    <>
      <PageHeader crumbs={[{ label: "Expenses", href: "/expenses" }, { label: "New expense" }]} title="Record an expense" subtitle="Wages, rent, fuel and other running costs." />
      <ExpenseForm today={today} month={{ revenue: month.revenue, expenses: month.expenses, profit: month.profit }} />
    </>
  );
}
