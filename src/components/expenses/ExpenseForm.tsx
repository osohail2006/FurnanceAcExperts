"use client";
import { addExpense } from "@/actions/expenses";
import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import { Choices, DatePick, MoneyInput, Section, SumRow } from "@/components/forms/controls";
import { round2 } from "@/lib/billing";
import { formatDate, formatMonth } from "@/lib/dates";
import { money } from "@/lib/format";
import { EXPENSE_CATEGORIES } from "@/types";

/** Admin only: this month's figures come from the server to show what the new expense does to profit. */
export default function ExpenseForm({ today, month }: { today: string; month: { revenue: number; expenses: number; profit: number } }) {
  return (
    <ActionForm
      action={addExpense}
      submit="Record expense"
      draft="expense:new"
      summary={(v) => {
        const amount = Number(v.get("amount")) || 0;
        const date = v.get("date") || today;
        const thisMonth = date.slice(0, 7) === today.slice(0, 7);
        const after = round2(month.profit - (thisMonth ? amount : 0));
        const share = month.revenue > 0 ? Math.min(100, Math.round(((month.expenses + (thisMonth ? amount : 0)) / month.revenue) * 100)) : 100;
        return (
          <>
            <div className="sum-head"><span>Expense</span>{v.get("category") && <span className="sum-chip">{v.get("category")}</span>}</div>
            <div className="sum-who">
              <b className={v.get("description") ? undefined : "sum-placeholder"}>{v.get("description") || "What was it for?"}</b>
              <span>{formatDate(date)}</span>
            </div>
            <p className="sum-amount">{money(amount)}</p>
            <div className="sum-sec">
              <span className="sum-label">{thisMonth ? `Effect on ${formatMonth(today)}` : `Counts toward ${formatMonth(date)}`}</span>
              {thisMonth ? (
                <>
                  <SumRow label="Revenue">{money(month.revenue)}</SumRow>
                  <SumRow label="Expenses">{money(round2(month.expenses + amount))}</SumRow>
                  <div className="sum-bar" aria-hidden="true"><i style={{ width: `${share}%` }} /></div>
                  <small className="sum-note">{share}% of this month&apos;s revenue goes to expenses</small>
                </>
              ) : (
                <p className="sum-note">It doesn&apos;t change this month&apos;s profit.</p>
              )}
            </div>
            <div className="sum-total">
              <SumRow label="Profit now" muted>{money(month.profit)}</SumRow>
              <SumRow label="Profit after" strong>{money(after)}</SumRow>
            </div>
          </>
        );
      }}
    >
      <Section n={1} title="What" hint="Don't add stock purchases here; they count when the unit is sold.">
        <Field label="Description" wide><input name="description" required maxLength={200} placeholder="e.g. Van fuel, week 52" /></Field>
        <div className="field wide">
          <span>Category</span>
          <Choices name="category" label="Category" look="chips" defaultValue="Other" options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))} />
        </div>
      </Section>
      <Section n={2} title="How much and when">
        <Field label="Amount"><MoneyInput big name="amount" min="0.01" required /></Field>
        <div className="field wide"><span>Date</span><DatePick name="date" today={today} max={today} /></div>
      </Section>
    </ActionForm>
  );
}
