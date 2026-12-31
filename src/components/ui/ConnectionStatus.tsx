"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import FanScene from "@/components/ui/FanScene";
import { SHOWN_EVENT, WATCH_EVENT } from "@/components/ui/Toaster";

type State = "ok" | "offline" | "slow" | "back";
const SLOW_AFTER_MS = 7000;

/**
 * A small pill at the top of the screen when the connection drops, when a save is taking unusually long,
 * and briefly when the connection is back. Stays out of the way otherwise.
 */
export default function ConnectionStatus() {
  const [state, setState] = useState<State>("ok");
  const slowTimer = useRef<number>();
  const backTimer = useRef<number>();

  useEffect(() => {
    const offline = () => {
      window.clearTimeout(backTimer.current);
      setState("offline");
    };
    const online = () => {
      setState("back");
      backTimer.current = window.setTimeout(() => setState((s) => (s === "back" ? "ok" : s)), 3500);
    };
    const waiting = () => {
      window.clearTimeout(slowTimer.current);
      slowTimer.current = window.setTimeout(() => setState((s) => (s === "ok" ? "slow" : s)), SLOW_AFTER_MS);
    };
    const answered = () => {
      window.clearTimeout(slowTimer.current);
      setState((s) => (s === "slow" ? "ok" : s));
    };
    if (!navigator.onLine) setState("offline");
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    window.addEventListener(WATCH_EVENT, waiting);
    window.addEventListener(SHOWN_EVENT, answered);
    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
      window.removeEventListener(WATCH_EVENT, waiting);
      window.removeEventListener(SHOWN_EVENT, answered);
      window.clearTimeout(slowTimer.current);
      window.clearTimeout(backTimer.current);
    };
  }, []);

  // A new page is an answer too.
  const path = usePathname();
  useEffect(() => {
    window.clearTimeout(slowTimer.current);
    setState((s) => (s === "slow" ? "ok" : s));
  }, [path]);

  if (state === "ok") return null;
  return (
    <div className={`conn conn-${state}`} role="status" aria-live="polite">
      <FanScene mood={state === "offline" ? "offline" : state === "slow" ? "slow" : "calm"} size={34} />
      <span>
        {state === "offline" && <><b>You&apos;re offline.</b> Changes can&apos;t be saved until the connection is back. We&apos;ll tell you when it is.</>}
        {state === "slow" && <><b>Still working on it…</b> The connection seems slow. Please don&apos;t close the page.</>}
        {state === "back" && <><b>Back online.</b> You can carry on.</>}
      </span>
    </div>
  );
}
