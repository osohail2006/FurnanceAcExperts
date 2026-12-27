import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { can, type Permission } from "@/lib/permissions";
import { currentUser } from "@/server/auth";
import { UserError } from "@/server/errors";
import { flash } from "@/server/toast";
import { logActivity } from "@/server/data/activity";
import type { Activity, FormState, SessionUser } from "@/types";

/**
 * What an action reports when it worked.
 * `toast` is the title of the confirmation that pops up, `detail` a second line, `undo` a token for the Undo button,
 * `to` the page to go to next (stay put without it), `notice` a longer message shown on the form itself,
 * `link` a follow-up shown in the toast (e.g. "New job for them →").
 */
export type Outcome = { toast: string; detail?: string; undo?: string; link?: { label: string; href: string }; to?: string; notice?: string; log?: Omit<Activity, "id" | "at" | "by"> };

const NOTHING_CHANGED = "Nothing was changed. Correct this and try again.";

/** Next.js signals redirects and "not found" with errors; they must pass through untouched. */
const isNextSignal = (e: unknown) => typeof (e as { digest?: unknown })?.digest === "string" && (e as { digest: string }).digest.startsWith("NEXT_");

/**
 * Wraps every form submission: checks permission, runs `work`, refreshes the pages, pops up a toast, then goes to
 * `outcome.to` or stays put. On failure the toast and the form say what went wrong and how to fix it; nothing is saved.
 * `failed` is the toast title when it fails, e.g. "Couldn't save the customer".
 */
export async function run(permission: Permission, failed: string, work: (user: SessionUser) => Promise<Outcome>): Promise<FormState> {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!can(user.role, permission)) {
    const error = "Your account isn't allowed to do this.";
    flash({ kind: "error", title: failed, detail: error, fix: "Ask an administrator to do it for you." });
    return { error };
  }
  let outcome: Outcome;
  try {
    outcome = await work(user);
  } catch (e) {
    if (isNextSignal(e)) throw e;
    if (e instanceof UserError) {
      flash({ kind: "error", title: failed, detail: e.message, fix: e.fix ?? NOTHING_CHANGED });
      return { error: e.message };
    }
    console.error(e);
    const error = "Something went wrong on our side, so nothing was saved.";
    flash({ kind: "error", title: failed, detail: error, fix: "Try again. If it keeps happening, reload the page (F5) and try once more." });
    return { error };
  }
  // The feed is a nice-to-have: a failure to write it must not turn a saved change into an error.
  if (outcome.log) await logActivity({ ...outcome.log, by: user.name }).catch((e) => console.error("[activity]", e));
  revalidatePath("/", "layout");
  flash({ kind: "success", title: outcome.toast, detail: outcome.detail, undo: outcome.undo, link: outcome.link });
  if (outcome.to) redirect(outcome.to);
  return { ok: Date.now(), notice: outcome.notice };
}
