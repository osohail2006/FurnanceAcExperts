import "server-only";
import { toTrash } from "@/server/data/trash";
import { UserError } from "@/server/errors";
import { nextId, read, transaction } from "@/server/store";
import type { Expense } from "@/types";

export const listExpenses = async () => (await read()).expenses;
export const createExpense = (input: Omit<Expense, "id">) =>
  transaction((db) => {
    db.expenses.push({ ...input, id: nextId(db, "X") });
  });
export const deleteExpense = (id: string) =>
  transaction((db) => {
    const expense = db.expenses.find((e) => e.id === id);
    if (!expense) throw new UserError("This expense has already been deleted.", "Refresh the page to see the current list.");
    db.expenses = db.expenses.filter((e) => e.id !== id);
    return { expense, undo: toTrash(db, { kind: "expense", record: expense }) };
  });
