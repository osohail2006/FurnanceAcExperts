"use client";
import { useEffect, useState, useTransition } from "react";
import { changeJobStatus } from "@/actions/jobs";
import { askConfirm } from "@/components/ui/ConfirmDialog";
import { watchForToast } from "@/components/ui/Toaster";
import { toneFor } from "@/lib/status";
import { JOB_STATUSES, type JobStatus } from "@/types";

/**
 * One tap changes the job's status. The new status shows at once and the save runs behind it;
 * if the server refuses, it goes back and the toast says why.
 */
export default function JobStatusPicker({ id, status }: { id: string; status: JobStatus }) {
  const [shown, setShown] = useState(status);
  const [pending, start] = useTransition();
  useEffect(() => setShown(status), [status]);

  const pick = async (next: JobStatus) => {
    if (next === shown || pending) return;
    if (next === "Cancelled" && !(await askConfirm({ message: `Cancel job ${id}? Its units go back to being free for other jobs.`, ok: "Cancel job", cancel: "Keep job", danger: true }))) return;
    const before = shown;
    setShown(next);
    const data = new FormData();
    data.set("id", id);
    data.set("status", next);
    watchForToast();
    start(async () => {
      const result = await changeJobStatus({}, data);
      if (result.error) setShown(before);
    });
  };

  return (
    <div className="status-picker" role="radiogroup" aria-label="Job status" aria-busy={pending}>
      {JOB_STATUSES.map((s) => (
        <button key={s} type="button" role="radio" aria-checked={s === shown} className={`sp-opt tone-${toneFor(s)}${s === shown ? " on" : ""}`} onClick={() => pick(s)}>
          <i aria-hidden="true" />{s}
        </button>
      ))}
    </div>
  );
}
