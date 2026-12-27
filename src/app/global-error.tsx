"use client";
import ErrorScreen from "@/components/ui/ErrorScreen";
import "./globals.css";

/** Last resort when even the outer layout fails. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <main className="err-page"><ErrorScreen reset={reset} digest={error.digest} /></main>
      </body>
    </html>
  );
}
