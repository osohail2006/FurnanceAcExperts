/** Shown at once while a page loads, so a tab switch never feels frozen. */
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
    </div>
  );
}
