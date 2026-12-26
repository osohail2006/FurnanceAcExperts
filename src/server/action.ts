import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { can, type Permission } from "@/lib/permissions";
import { currentUser } from "@/server/auth";
import { UserError } from "@/server/errors";
import type { FormState, SessionUser } from "@/types";

/**
 * Wraps every form submission: checks permission, turns UserErrors into a message on the form,
 * refreshes the pages, then goes to the path `work` returns, or stays put and shows `{ notice }` if it returns one.
 */
export async function run(
  permission: Permission,
  work: (user: SessionUser) => Promise<string | { notice: string } | void>,
): Promise<FormState> {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!can(user.role, permission)) return { error: "You don't have permission to do this." };
  let result: string | { notice: string } | void;
  try {
    result = await work(user);
  } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  if (typeof result === "string") redirect(result);
  return { ok: Date.now(), notice: result?.notice };
}
