"use client";
import { useEffect } from "react";

/** Records kept in this browser for "Recently viewed" in the search box. Labels only, no money. */
export type RecentKind = "customer" | "job" | "invoice" | "unit" | "lead";
export type Recent = { href: string; label: string; sub?: string; kind: RecentKind; at: number };
const KEY = "recent-items";
const MAX = 8;

export function readRecent(): Recent[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Put on a record's page: remembers it as recently viewed. Renders nothing. */
export default function TrackRecent({ href, label, sub, kind }: Omit<Recent, "at">) {
  useEffect(() => {
    try {
      const list = readRecent().filter((r) => r.href !== href);
      localStorage.setItem(KEY, JSON.stringify([{ href, label, sub, kind, at: Date.now() }, ...list].slice(0, MAX)));
    } catch {
      // Private mode or storage full: recently viewed is a convenience, so just skip it.
    }
  }, [href, label, sub, kind]);
  return null;
}
