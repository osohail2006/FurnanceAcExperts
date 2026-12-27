"use server";
import { today } from "@/lib/dates";
import { money } from "@/lib/format";
import { run } from "@/server/action";
import { createExpense, deleteExpense } from "@/server/data/expenses";
import { UserError } from "@/server/errors";
import { date, number, oneOf, text } from "@/server/form";
import { EXPENSE_CATEGORIES, type FormState } from "@/types";

export async function addExpense(_: FormState, fd: FormData): Promise<FormState> {
  return run("finance", "Couldn't record the expense", async () => {
    const expenseDate = date(fd, "date", "Date");
    if (expenseDate > today()) throw new UserError("The expense date can't be in the future.", "Pick today or an earlier date.");
    const input = {
      date: expenseDate,
      category: oneOf(fd, "category", "Category", EXPENSE_CATEGORIES),
      description: text(fd, "description", "Description"),
      amount: number(fd, "amount", "Amount", { min: 0.01 }),
    };
    await createExpense(input);
    return { toast: "Expense recorded", detail: `${input.description} · ${money(input.amount)}`, to: "/expenses", link: { label: "Add another →", href: "/expenses/new" }, log: { kind: "money", text: `recorded an expense: ${input.description} (${money(input.amount)})`, href: "/expenses" } };
  });
}
export async function removeExpense(_: FormState, fd: FormData): Promise<FormState> {
  return run("finance", "Couldn't delete the expense", async () => {
    const { expense, undo } = await deleteExpense(text(fd, "id", "Expense"));
    return { toast: "Expense deleted", detail: `${expense.description} · ${money(expense.amount)}`, undo, log: { kind: "money", text: `deleted the expense ${expense.description}`, href: "/expenses" } };
  });
}
