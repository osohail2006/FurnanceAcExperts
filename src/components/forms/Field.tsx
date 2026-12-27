import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

/**
 * Label above an input. `wide` spans the whole form.
 * Plain inputs get an empty placeholder when they have none, so CSS can tell an empty field from a filled one
 * (the green check only shows on filled, valid fields).
 */
export default function Field({ label, hint, wide, children }: { label: string; hint?: string; wide?: boolean; children: ReactNode }) {
  const child = isValidElement(children) && children.type === "input" && !(children.props as { placeholder?: string }).placeholder
    ? cloneElement(children as ReactElement<{ placeholder?: string }>, { placeholder: " " })
    : children;
  return (
    <label className={`field${wide ? " wide" : ""}`}>
      <span>{label}</span>
      {child}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Options({ values }: { values: readonly string[] }) {
  return <>{values.map((v) => <option key={v}>{v}</option>)}</>;
}
