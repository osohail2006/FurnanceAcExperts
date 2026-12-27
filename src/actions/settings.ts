"use server";
import { money } from "@/lib/format";
import { run } from "@/server/action";
import { setMonthlyGoal } from "@/server/data/settings";
import { number } from "@/server/form";
import type { FormState } from "@/types";

export async function saveMonthlyGoal(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", "Couldn't change the monthly goal", async () => {
    const goal = number(fd, "goal", "Monthly goal", { min: 1, max: 100_000_000 });
    await setMonthlyGoal(goal);
    return { toast: "Monthly goal set", detail: `${money(goal)} in revenue each month` };
  });
}
