/** Looks up names by id: nameFinder(customers)("C-001") */
export function nameFinder(rows: { id: string; name: string }[]) {
  const names = new Map(rows.map((r) => [r.id, r.name]));
  return (id: string) => names.get(id) ?? "Unknown";
}
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
