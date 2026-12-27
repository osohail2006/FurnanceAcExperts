"use client";
import { useEffect, useState } from "react";
import FanScene from "@/components/ui/FanScene";

/** Appears under the loading skeleton only if a page takes unusually long. */
export default function SlowNotice({ after = 4000 }: { after?: number }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setShow(true), after);
    return () => window.clearTimeout(t);
  }, [after]);
  if (!show) return null;
  return (
    <div className="slow-notice" role="status">
      <FanScene mood="slow" size={72} />
      <p><b>Taking a little longer than usual…</b><br />The connection may be slow. The page will appear on its own.</p>
    </div>
  );
}
