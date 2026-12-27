"use client";
import ErrorScreen from "@/components/ui/ErrorScreen";

/** A signed-in page failed: the sidebar stays, the page area shows what happened and how to fix it. */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen reset={reset} digest={error.digest} />;
}
