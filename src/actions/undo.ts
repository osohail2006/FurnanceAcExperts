"use server";
import { run } from "@/server/action";
import { removePayment } from "@/server/data/invoices";
import { setJobStatus } from "@/server/data/jobs";
import { restore, trashKind } from "@/server/data/trash";
import { UserError } from "@/server/errors";
import { JOB_STATUSES, type FormState, type JobStatus } from "@/types";

/**
 * The Undo button on a toast. The token says what to undo:
 * "trash:<token>" puts back a deleted record, "job:<id>:<status>" sets a job's status back,
 * "pay:<invoice>:<payment>" takes off a payment that was just recorded.
 * Each needs the same permission as the action it undoes.
 */
export async function undo(token: string): Promise<FormState> {
  const [kind, a = "", b = ""] = String(token).split(":");
  if (kind === "job") {
    return run("records", "Couldn't undo the status change", async () => {
      if (!(JOB_STATUSES as readonly string[]).includes(b)) throw new UserError("This can no longer be undone.", "Change the status by hand on the job page.");
      await setJobStatus(a, b as JobStatus);
      return { toast: `Job ${a} is back to ${b}` };
    });
  }
  if (kind === "pay") {
    return run("finance", "Couldn't undo the payment", async () => {
      await removePayment(a, b);
      return { toast: "Payment taken off", detail: `Invoice ${a} is back to its earlier balance` };
    });
  }
  const what = kind === "trash" ? await trashKind(a) : null;
  const permission = what === "customer" ? "records" : what === "unit" ? "manage" : "finance";
  return run(what ? permission : "records", "Couldn't undo", async () => {
    if (!what) throw new UserError("This can no longer be undone.", "Undo works for 10 minutes. After that, add it again by hand.");
    return { toast: await restore(a) };
  });
}
