import "server-only";
import { read, transaction } from "@/server/store";

export const getSettings = async () => (await read()).settings;
export const setMonthlyGoal = (goal: number) =>
  transaction((db) => {
    db.settings.monthlyGoal = goal;
  });
