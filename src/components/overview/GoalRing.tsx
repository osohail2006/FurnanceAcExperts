"use client";
import { useState } from "react";
import { saveMonthlyGoal } from "@/actions/settings";
import ActionForm from "@/components/forms/ActionForm";

const R = 26;
const C = 2 * Math.PI * R;
const short = (n: number) => (n >= 1000 ? `$${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}k` : `$${Math.round(n)}`);

/** This month's revenue against the owner's goal. The ring fills on load; reaching the goal earns a glow. */
export default function GoalRing({ revenue, goal, month, canEdit }: { revenue: number; goal: number; month: string; canEdit: boolean }) {
  const [editing, setEditing] = useState(false);
  const share = goal > 0 ? revenue / goal : 0;
  const pct = Math.round(share * 100);
  const done = share >= 1;
  return (
    <div className={`goal${done ? " done" : ""}`}>
      <svg className="goal-ring" viewBox="0 0 64 64" role="img" aria-label={`${pct}% of the ${month} goal`}>
        <circle className="goal-track" cx="32" cy="32" r={R} />
        <circle className="goal-fill" cx="32" cy="32" r={R} style={{ strokeDasharray: `${Math.min(share, 1) * C} ${C}` }} />
        <text x="32" y="36" textAnchor="middle">{pct}%</text>
      </svg>
      <div className="goal-text">
        {editing ? (
          <ActionForm action={saveMonthlyGoal} submit="Save" className="goal-form" buttonClass="btn sm">
            <input name="goal" type="number" min="1" step="100" defaultValue={goal} aria-label="Monthly revenue goal ($)" autoFocus />
            <button type="button" className="link-btn" onClick={() => setEditing(false)}>Close</button>
          </ActionForm>
        ) : (
          <>
            <b>{done ? "Goal reached!" : `${month} goal`}</b>
            <span>{short(revenue)} of {short(goal)}</span>
            {canEdit && <button type="button" className="link-btn goal-edit" onClick={() => setEditing(true)}>Change goal</button>}
          </>
        )}
      </div>
    </div>
  );
}
