import Link from "next/link";
import { simulateCall } from "@/actions/calls";
import { connectDemoQuickBooks, disconnectQuickBooks, saveQuickBooksSettings, sendToQuickBooks, switchLive, testRingCentral } from "@/actions/connections";
import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import PageHeader from "@/components/layout/PageHeader";
import StatusPill from "@/components/ui/StatusPill";
import { formatDate, today as getToday } from "@/lib/dates";
import { plural } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { callsToReview, getPhone } from "@/server/data/calls";
import { getQuickBooks, quickBooksSummary } from "@/server/data/quickbooks";
import { appUrl, secretReady } from "@/server/integrations";
import { QB_KEYS, quickBooksChoices, quickBooksDemo, quickBooksReady, quickBooksSandbox } from "@/server/quickbooks";
import { phoneMode, RC_KEYS } from "@/server/ringcentral";

const ago = (iso: string) => {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  return min < 1 ? "just now" : min < 60 ? `${min} min ago` : min < 1440 ? `${Math.round(min / 60)} h ago` : `${Math.round(min / 1440)} days ago`;
};
/** Which settings are in place. Only whether they are set is shown, never their values. */
const Keys = ({ names }: { names: readonly string[] }) => (
  <ul className="keys">{[...names, "SESSION_SECRET"].map((k) => { const ok = k === "SESSION_SECRET" ? secretReady() : !!process.env[k]; return <li key={k} className={ok ? "ok" : undefined}><code>{k}</code><span>{ok ? "Set" : "Missing"}</span></li>; })}</ul>
);

export default async function ConnectionsPage() {
  await requirePage("manage");
  const [phone, qb, counts] = await Promise.all([getPhone(), getQuickBooks(), quickBooksSummary()]);
  const mode = phoneMode();
  const base = appUrl();
  const review = await callsToReview();
  const todayCalls = phone.calls.filter((c) => c.at.startsWith(getToday())).length;
  const ready = quickBooksReady(), demoOk = quickBooksDemo();
  const choices = qb && !qb.broken && (qb.demo || ready) ? await quickBooksChoices(qb).catch(() => null) : null;
  const select = (name: string, list: { id: string; name: string }[], value: string | undefined) => (
    <select name={name} defaultValue={value ?? ""}><option value="">Choose…</option>{list.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
  );
  return (
    <>
      <PageHeader eyebrow="CONNECTIONS" title="Connections" subtitle="The other tools this app works with, and whether they are working." />
      <div className="conns">
        <div className="stack">
        <section className="cd conn-card">
          <header><span className="tint t-heat big"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg></span>
            <div><h3>RingCentral</h3><p>Calls land in Calls &amp; leads by themselves.</p></div>
            <StatusPill status={mode === "demo" ? "Demo" : mode === "off" ? "Not connected" : phone.lastError ? "Needs attention" : phone.lastSyncAt ? "Connected" : "Ready"} />
          </header>
          {phone.lastError && mode === "real" && <p className="form-error">{phone.lastError}</p>}
          <div className="conn-nums"><div><b>{todayCalls}</b><span>calls today</span></div><div><b>{review}</b><span>to sort</span></div><div><b>{phone.lastSyncAt ? ago(phone.lastSyncAt) : "never"}</b><span>last read</span></div></div>
          {mode === "demo" && (
            <>
              <p className="sub small">These are pretend calls. Try one: it rings on this screen, shows who is calling, and lands in the list.</p>
              <div className="btn-row"><ActionForm action={simulateCall} submit="Simulate a call" className="inline" buttonClass="btn" /><Link className="btn ghost" href="/leads">See the calls</Link></div>
            </>
          )}
          {mode === "real" && (
            <div className="btn-row">
              <ActionForm action={testRingCentral} submit="Test and read calls" className="inline" buttonClass="btn" />
              <ActionForm key={String(!!phone.webhook)} action={switchLive} submit={phone.webhook ? "Turn the live pop-up off" : "Turn the live pop-up on"} className="inline" buttonClass="btn ghost" hidden={{ on: phone.webhook ? "no" : "yes" }} />
            </div>
          )}
          <details className="fold-list" open={mode === "off"}>
            <summary><b>{mode === "real" ? "Setup" : "Connect the real account"}</b><span>About 20 minutes, once</span></summary>
            <ol className="steps">
              <li>A RingCentral <b>administrator</b> signs in at developers.ringcentral.com and creates a <b>REST API app</b> with <b>JWT</b> login, private to the company.</li>
              <li>Give it the permissions <b>Read Call Log</b>, <b>Call Control</b> and <b>Webhook Subscriptions</b>. The last two are only for the pop-up while the phone rings.</li>
              <li>Create a <b>JWT credential</b> for that app, still signed in as the administrator.</li>
              <li>Put the client ID, client secret and JWT in the app&apos;s environment variables and restart it:<Keys names={RC_KEYS} /></li>
              <li>Come back here and press <b>Test and read calls</b>, then turn on the live pop-up (needs the app on its public address).</li>
            </ol>
            <p className="sub small">Read only: number, caller ID, time, length and who answered. No recordings, and nothing is changed in RingCentral.</p>
          </details>
        </section>
        <section className="cd conn-card slim">
          <header><span className="tint t-leaf big"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4.2A8 8 0 1 1 8.4 19L4 20Z" /></svg></span><div><h3>WhatsApp</h3><p>Opens with the message typed in, you press send. Nothing to set up.</p></div><StatusPill status="Ready" /></header>
        </section>
        <section className="cd conn-card slim">
          <header><span className="tint t-cool big"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v3M17 3v3M4 8.5h16M5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-12A1.5 1.5 0 0 1 5.5 5Z" /></svg></span><div><h3>Google Calendar</h3><p>Each appointment has an Add button. It does not sync by itself.</p></div><StatusPill status="Ready" /></header>
        </section>
        </div>
        <section className="cd conn-card">
          <header><span className="tint t-leaf big"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3" /></svg></span>
            <div><h3>QuickBooks Online</h3><p>Invoices, payments and cancellations are sent there.</p></div>
            <StatusPill status={!qb ? "Not connected" : qb.broken ? "Needs attention" : qb.demo ? "Demo" : "Connected"} />
          </header>
          {qb?.broken && <p className="form-error">{qb.broken} Press Connect QuickBooks to sign in again.</p>}
          {qb && (
            <>
              <p className="sub small">{qb.demo ? "A pretend company: nothing leaves this computer." : `${qb.company}${quickBooksSandbox ? " (sandbox, for testing)" : ""} · connected by ${qb.connectedBy} on ${formatDate(qb.connectedAt)}`}</p>
              <div className="conn-nums"><div><b>{counts.sent}</b><span>sent</span></div><div><b>{counts.waiting}</b><span>on the way</span></div><div><b className={counts.failed ? "bad" : undefined}>{counts.failed}</b><span>failed</span></div></div>
              {choices ? (
                <ActionForm key={`${qb.item?.id}|${qb.taxCode?.id}|${qb.zeroTaxCode?.id}|${qb.autoSend}`} action={saveQuickBooksSettings} submit="Save settings" buttonClass="btn ghost" keepValues>
                  <Field label="Item for invoice lines" wide>{select("item", choices.items, qb.item?.id)}</Field>
                  <Field label="Tax code, invoices with tax">{select("taxCode", choices.taxCodes, qb.taxCode?.id)}</Field>
                  <Field label="Tax code, invoices without tax">{select("zeroTaxCode", choices.taxCodes, qb.zeroTaxCode?.id)}</Field>
                  <div className="checks wide"><label><input type="checkbox" name="autoSend" defaultChecked={qb.autoSend} /> Send new invoices by themselves</label></div>
                </ActionForm>
              ) : !qb.broken && <p className="sub small">The items and tax codes couldn&apos;t be read just now. Reload the page to try again.</p>}
            </>
          )}
          <div className="btn-row">
            {/* A plain link: the sign-in happens on QuickBooks' own page. */}
            {ready && (!qb || qb.demo || qb.broken) && <a className="btn" href="/api/quickbooks/connect">Connect QuickBooks</a>}
            {demoOk && !qb && <ActionForm action={connectDemoQuickBooks} submit="Connect the demo company" className="inline" buttonClass="btn" />}
            {qb && !qb.broken && counts.never + counts.failed > 0 && (
              <ActionForm action={sendToQuickBooks} submit={`Send ${plural(counts.never + counts.failed, "invoice")} not there yet`} className="inline" buttonClass="btn ghost"
                confirm={`Send ${plural(counts.never + counts.failed, "invoice")} to QuickBooks? If some were typed in there by hand before, they would be there twice.`} />
            )}
            <a className="btn ghost" href="/export/quickbooks" download>Invoices as CSV</a>
            {qb && <ActionForm action={disconnectQuickBooks} submit="Disconnect" className="inline" buttonClass="btn danger" confirm="Disconnect QuickBooks? New invoices are no longer sent. Invoices already there stay there." />}
          </div>
          <details className="fold-list" open={!qb && !demoOk && !ready}>
            <summary><b>{qb && !qb.demo ? "Setup" : "Connect the real company"}</b><span>QuickBooks Online only</span></summary>
            <ol className="steps">
              <li>Sign in at developer.intuit.com and create an app with the <b>Accounting</b> scope.</li>
              <li>Add this redirect address to it: <code>{base}/api/quickbooks/callback</code></li>
              <li>Put its client ID and secret in the app&apos;s environment variables and restart it:<Keys names={QB_KEYS} /></li>
              <li>Test first with the sandbox company. Then use the production keys and set <code>QUICKBOOKS_ENVIRONMENT</code> to <code>production</code>.</li>
              <li>Come back here and press <b>Connect QuickBooks</b>, then choose the item and tax codes.</li>
            </ol>
            <p className="sub small">QuickBooks Desktop can&apos;t be connected this way: use the CSV file for it.</p>
          </details>
        </section>
      </div>
    </>
  );
}
