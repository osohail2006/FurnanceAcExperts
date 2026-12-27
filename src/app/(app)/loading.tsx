import SlowNotice from "@/components/ui/SlowNotice";

/** Shown at once while a page loads, so a tab switch never feels frozen. After 4 s it says the connection may be slow. */
export default function AppLoading() {
  return (
    <div className="page-loading" aria-busy="true" aria-label="Loading page">
      <div className="top-progress" />
      <div className="sk sk-eyebrow" />
      <div className="sk sk-title" />
      <div className="sk sk-sub" />
      <div className="kp kp4">
        <div className="sk sk-kpi" />
        <div className="sk sk-kpi" />
        <div className="sk sk-kpi" />
        <div className="sk sk-kpi" />
      </div>
      <div className="cd"><div className="sk sk-block" /></div>
      <SlowNotice />
    </div>
  );
}
