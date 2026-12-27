"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import FanScene from "@/components/ui/FanScene";

/**
 * Full-page message when a page can't be shown. Says plainly what happened and what to do,
 * and tells a dropped connection apart from a fault in the app.
 */
export default function ErrorScreen({ reset, digest }: { reset?: () => void; digest?: string }) {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return (
    <div className="err-screen" role="alert">
      <FanScene mood={offline ? "offline" : "error"} />
      {offline ? (
        <>
          <h1>You&apos;re offline</h1>
          <p>This page needs the internet to load. Nothing you already saved is lost.</p>
          <p className="err-fix"><b>How to fix:</b> check your Wi-Fi or cable. The page will be ready as soon as you&apos;re back. Then press Try again.</p>
        </>
      ) : (
        <>
          <h1>Something got stuck</h1>
          <p>This page hit a problem while loading. Everything you saved before is safe.</p>
          <p className="err-fix"><b>How to fix:</b> press Try again. If it keeps happening, reload the page (F5), or go back to the overview and open it again.</p>
        </>
      )}
      <div className="btn-row">
        {reset && <button type="button" className="btn" onClick={reset}>Try again</button>}
        <Link className="btn ghost" href="/">Go to overview</Link>
      </div>
      {digest && !offline && <p className="err-code">Error reference: {digest}</p>}
    </div>
  );
}
