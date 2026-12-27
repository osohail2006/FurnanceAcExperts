import Link from "next/link";
import FanScene from "@/components/ui/FanScene";

/** Unknown address, or a record that has been deleted. */
export default function NotFound() {
  return (
    <main className="err-page">
      <div className="err-screen">
        <FanScene mood="lost" />
        <h1>This page has drifted off</h1>
        <p>The link may be old, or the record was deleted.</p>
        <p className="err-fix"><b>How to fix:</b> go back to the overview, or use the search box to find what you were looking for.</p>
        <div className="btn-row">
          <Link className="btn" href="/">Go to overview</Link>
          <Link className="btn ghost" href="/search">Search</Link>
        </div>
      </div>
    </main>
  );
}
