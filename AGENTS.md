# AGENTS.md — Furnace & AC Experts business manager

Living record of this project. **Any human or AI agent working here must read this first and update it after every change** (Status, Structure, Decision log).

## Purpose
Internal web app for a heating, cooling and generator service business: customers, service jobs, invoices and dues, appointments, technicians, and equipment stock with buy/sell profit. Priority: efficient and as simple as possible for the client. Scope will grow.

## Stack
Next.js 14.2.35 (App Router, server actions) · React 18 · TypeScript · plain CSS (`src/app/globals.css`). One extra package: `pg` (Postgres driver). Data: Postgres when `DATABASE_URL` is set, otherwise demo data in a local JSON file.

## Run
`npm install` then `npm run dev` (http://localhost:3000) while developing. To *use* the app locally, `npm run preview` (build + start): pages are prebuilt and much faster than dev mode. Don't build while `npm run dev` is running (they share `.next`). Keep the project outside OneDrive: syncing `node_modules`/`.next` makes everything slow.
- Environment variables are listed in `.env.example`. Locally `.env.local` holds `SESSION_SECRET` (required in production once `DATABASE_URL` is set; on demo data a fixed secret is used).
- Without `DATABASE_URL`: demo data in `.data/db.json` (git-ignored), created by `demoData()` in `src/data/seed.ts`; demo logins `admin / admin123`, `entry / entry123` are shown on the login page. A demo file from an older data version is replaced automatically. On Vercel this mode runs with no settings at all (owner's choice, for showing the app); the data sits in a temporary folder per server instance and is not kept. Set `DATABASE_URL` before real data is entered.
- With `DATABASE_URL` (any Postgres): the table `app_data` is created on first use and starts empty with one admin from `ADMIN_USERNAME` / `ADMIN_PASSWORD` (10+ chars). Further users are added on the Users page.

## Structure
```
src/app/layout.tsx, login/     root layout (loads the Plus Jakarta Sans font with next/font), login page
src/app/(app)/loading.tsx     skeleton shown while any signed-in page loads
src/app/(app)/                 all signed-in pages (the folder name is not in the URL); layout.tsx = Sidebar + page + Footer
  page.tsx                     Overview: AdminOverview or StaffOverview depending on role
  customers/ jobs/ appointments/ inventory/     both roles (inventory without money for data entry)
  customers/import, inventory/import            CSV / pasted-from-Excel import of the client's old sheets
  invoices/ expenses/ profit/ technicians/ users/   admin only
  account/                     change your own password
  search/                      results for the overview search box
src/actions/                   server actions: read + validate the form, call server/data, redirect
src/server/data/               ALL data access, one file per entity; reports.ts = revenue, profit, dues, chart figures
src/server/store.ts            storage: Postgres document (row-locked transactions) or local demo JSON file (read / transaction / nextId)
src/server/import.ts           maps the client's sheet columns to records; importReport
src/server/auth.ts             session cookie, requirePage(permission); server/data/users.ts = login limit, sessions, user management
src/server/action.ts           run(permission, failedTitle, work): wrapper every action uses; work returns an Outcome (toast, detail, undo, to, notice, log)
src/server/toast.ts            flash(toast): short-lived cookie that carries the toast to the next page; components/ui/Toaster.tsx shows it
src/server/data/trash.ts       deleted/changed records kept 10 minutes for Undo (toTrash, restore); actions/undo.ts is the Undo button
src/server/data/activity.ts    activity feed (logActivity, listActivity); actions add a line by returning `log` from run()
src/server/data/settings.ts    owner settings kept with the data (monthly revenue goal)
src/components/overview/       DayAndActivity = TodaySchedule (live "now" line) + ActivityFeed; GoalRing; TopBar (page heading); SearchBox (recently viewed)
src/components/layout/Logo.tsx SVG + text logo (sidebar, login); the printed invoice still uses public/logo.png
src/components/ui/             also FanScene (looping fan for error/offline/slow screens), ErrorScreen, ConnectionStatus, SlowNotice, Toaster, TrackRecent
src/app/(app)/error.tsx, src/app/not-found.tsx, src/app/global-error.tsx   custom error pages
src/app/(app)/activity/        full activity history
src/server/form.ts, errors.ts  form validation; UserError = message shown on the form
src/data/seed.ts               demoData() (demo file) and startingData() (new database: admin from env)
src/lib/                       pure helpers: billing (invoice maths), equipment (unit status, warranty), csv (sheet, date and money parsing), dates, schedule (clashes), permissions, status, format, range, calendar, names
src/config/                    business.ts (contact details, tax, payment terms, time zone), nav.ts (menu)
src/components/ui/             DataTable, RecordsTable (search + filters + sorting), KpiCard + CountUp + KpiRow (expand button for a row of cards), StatusPill, charts, PrintButton
src/components/forms/          ActionForm (form + error/notice + saving/saved state), Field, Options, ImportForm
src/components/<area>/         views and forms for each area
src/types/index.ts             shared types and option lists
```

## Conventions
- Every page starts with `await requirePage("records" | "finance" | "manage")`; every action goes through `run(...)`. Hiding a link is not protection.
- Every action returns a toast title (and usually a detail line and an activity `log`). Throw `new UserError(whatWentWrong, howToFixIt)`; without a fix the toast says nothing was changed and to correct it.
- Whatever is passed to a `"use client"` component reaches the browser. Never pass prices, costs or invoices to it for users without `finance`.
- What each role may do is defined only in `lib/permissions.ts`.
- Pages and actions never import `server/store.ts`; only `server/data/*` does.
- List pages use `RecordsTable`; simple tables use `DataTable`; forms use `ActionForm` + `Field`.
- Dates are plain strings (`YYYY-MM-DD`, `YYYY-MM-DDTHH:mm`); use `lib/dates.ts`, not `new Date()`.
- Colours live in `globals.css`; status colours in `lib/status.ts`. Write plain hex colours there, then run `npm run theme`: it turns them into `var(--bg-…)`/`var(--fg-…)`/`var(--bd-…)`/`var(--pt-…)` and regenerates the dark values at the end of the file (never edit that generated block by hand).

## Database
`server/store.ts` keeps all data as one JSON document. With `DATABASE_URL` it is row 1 of `app_data` in Postgres, and every `transaction(...)` is a real transaction that locks the row (`select ... for update`), so several servers can't overwrite each other's changes. Reads may reuse data up to 1.5 s old; changes always work on fresh data. This is fine up to a few thousand records. When it grows past that, split the document into one table per array (invoice lines, payments and job parts as child tables) and rewrite the function bodies in `src/server/data/*.ts`, keeping names and return types; pages, components and actions should not need changes. `createInvoice` and `cancelInvoice` must stay all-or-nothing because they also change units. Bump `DB_VERSION` (store.ts and seed.ts) when the Db shape changes.

## Status
Working: login with two roles, overview with date ranges, customers with service history, jobs with units used, invoices (tax, print/PDF, partial and full payments, dues, overdue, cancel), appointments (week board, technician availability), technicians, unit inventory, expenses, equipment profit, search, users, own password change, CSV / Excel-paste import for customers and inventory.
Client data format applied (customers and inventory follow the client's sheets; inventory is one row per unit). Security fixes: `SESSION_SECRET` required in production with a database, login locked 15 minutes after 5 failures per user, sessions end on password change or removal, Next.js 14.2.35. Postgres storage added. Livelier UI: staggered entrance, KPI count-up, chart grow/draw, sliding nav marker, saved/saving button states, shimmer skeleton with top progress bar.
Checked: `npx tsc --noEmit` and `next build` pass; a logic script passed (imports with the client's headings and with no heading, two Date columns, duplicate skipping, unit job → invoice → cancel cycle, edited-job duplicate fix, login lock, sessions ending on password change, user rules); the Postgres path passed against a PGlite Postgres server (starts empty with env admin, 15 changes at once, rollback). Pages were built but **not viewed in a browser** after this change; the owner is testing by hand.

## To do
Set `SESSION_SECRET`, `DATABASE_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` (and `BUSINESS_TIME_ZONE`) in Vercel · Agree what the two inventory "Date" columns mean with the client · Split the data document into tables when records reach the thousands, then add server-side paging · Automatic Google Calendar sync · Email invoices · Maintenance plans · Technician phone view with checklist and signature.

## Decision log
- Data entry sees customers, jobs (including each job's service charge), appointments and the inventory without money columns (trade in allowance, Cool Cash, cost, sell price). No invoices, dues, revenue, expenses or profit. They can add, edit and import customers and jobs, but not change inventory or users.
- Revenue = invoices by issue date, before tax, cancelled excluded, whether or not paid. Expenses = buy price of equipment on those invoices + recorded expenses. Buying stock is not an expense until it is sold.
- A unit is noted on the job but leaves stock when the invoice is generated: the invoice sets `soldOnInvoice` and the customer address. Cancelling the invoice clears both. The invoice freezes the unit's cost, so later price changes don't alter past profit. A unit can be on only one open job.
- One active invoice per job. Invoices aren't edited: cancel (stock returns) and generate again. An invoiced job can't be edited or cancelled.
- Appointments can't overlap for one technician (checked in the form and again on the server). A technician who doesn't usually do the service is flagged, not blocked.
- Google Calendar: an "Add" link opens a pre-filled event; no API keys. It is not automatic sync.
- Tax defaults to 0% and the invoice contact details are blank until the client supplies them (`config/business.ts`).
- Customers follow the client's sheet: Name, Sale date, Installation date, Description, Lead Source, Ph, Address, Email ID. Only Name is required. Customer type and next service due were removed. Lead Source is free text with suggestions.
- Inventory follows the client's "inventory check" sheet, one row per physical unit: Date, Invoice No, PO, MODEL #, SERIAL #, CUSTOMER ADRESS, Date, Installation Date, Notes, Trade in allowance, Cool Cash, Warranty registration. The two "Date" columns have no agreed meaning yet, so they are `date` / `date2` and shown as "Date" / "Date (2)". Invoice No and PO are the client's own text, not this app's invoices.
- Unit status: Installed if it has an installation date; Sold if it has a customer address or an app invoice; otherwise In stock. Warranty counts as registered unless blank or "No"/"Pending"/"-". The old quantity-based stock, restock averaging and low-stock alerts were removed; the overview alerts on sold units without warranty registration instead.
- Cost and sell price stay on units as optional, admin-only fields (not in the client's sheet) so invoices and profit keep working. Units without prices count as $0 cost and are listed as unpriced on the profit page. Trade in allowance and Cool Cash are recorded only; they don't change profit until the client says how they should.
- Imports: CSV upload or rows pasted from Excel (tab-separated). Columns are matched by heading (case, spaces and "#" ignored); without a heading row the client's column order is used. Slashed dates are read month first unless the first number is over 12. Bad dates or amounts are left blank and listed in the report. Re-importing is safe: customers with the same name, phone and address, and units with a serial already on file, are skipped.
- Time zone: the device's own for now (owner's choice). `BUSINESS_TIME_ZONE` can set it without a code change; Vercel runs on UTC.
- Overview follows the client's `src/app/dashboard.png`; Customers follows `src/app/customers.png`. The customer detail panel opens on row click; "Appliances at site" is left out on request.
- Profit page: one row per unit with its Serial # (linked to the unit). Sold equipment: model, serial, customer, invoice, date, bought for, sold for, profit (from invoices). In stock: model, serial, received date, cost, sell price, expected profit; units without both prices show "Not set" and are left out of the totals.
- Overview KPI boxes show only a bold heading, a big value and one line under it. Their extra details (revenue/expenses, previous period, stock value, top dues) are hidden; one round button at the side of the row (`KpiRow`) opens or closes all four at once.
- Inventory table (`table.sheet`) fits the screen without sideways scrolling: cells wrap, dates are short (M/D/YY, as in the client's sheet), address and notes show two lines (full text on hover). Headings keep the client's names.
- Menu order: Overview, Customers, Jobs, Appointments, Inventory, Invoices, Expenses, Equipment profit, then the admin tabs Technicians and Users.
- Base text is 14px; table headings, pills and small notes are 12px minimum, for readability.
- A `.k span` rule once shrank KPI values to 12px because the count-up number is a span inside the value; `.k b.k-value span` now inherits the value size.
- The donut background circle needs `fill:none`; without it the centre fills black and hides the total.
- One font for the whole app: Plus Jakarta Sans, loaded by `next/font/google` and exposed as `--font-sans` on `<html>`. It is self-hosted at build time, so there is no runtime request to Google. Do not add a second font; it would add load.
- Navigation speed: `src/app/(app)/loading.tsx` gives instant feedback and lets Next prefetch the loading state. `experimental.staleTimes.dynamic` is 60 seconds so going back to a tab is instant. Server actions still call `revalidatePath("/", "layout")`, which clears this cache after every edit.
- Motion is CSS only (plus the tiny `CountUp` for KPI numbers), on opacity, transform, colour and shadow, with short durations. No animation library and no layout animations. Entrance animations use fill-mode `backwards` so they don't block hover transforms afterwards. `prefers-reduced-motion` turns them off.
- Only Completed jobs can be invoiced. A job with an active invoice can't be edited or change status; cancel the invoice first. The job page hides the status form and the invoice button until the job is Completed.
- A job created from an appointment must have the same customer and technician, and the appointment must not be cancelled. A linked appointment is changed only from its job; edits to the job update the appointment's details, date and status, and check for technician clashes.
- Payment dates can't be in the future or before the invoice issue date. Expense dates can't be in the future.
- Security: login cookies are signed with `SESSION_SECRET` (with a database the app refuses to run in production without a 32+ character one; on demo data, whose logins are shown on the login page, a fixed secret is used so the demo runs on Vercel with no settings) and carry the user's `sessionVersion`, so changing a password or removing a user ends their sessions. 5 failed logins lock that user for 15 minutes (stored with the data, so it works across servers). Passwords need 10+ characters. There must always be at least one admin, and admins can't remove themselves.
- Toasts: every action pops up a confirmation (bottom right) or an error saying what went wrong and how to fix it. The server sets a short-lived, non-secret `toast` cookie (base64url JSON) so the toast survives redirects; the Toaster reads it on page change and while a form waits for its answer. Success toasts stay 5 s (9 s with Undo), errors 12 s; hovering pauses them. Undo is offered for deleting a customer, unit or expense, recording or removing a payment, cancelling an invoice and changing a job's status. It works for 10 minutes and re-checks the rules (e.g. a serial # added again since, an invoice that now has a replacement), refusing with a clear reason. Inline form errors stay as well.
- Overview bottom row: "Today's schedule" replaced the upcoming-appointments table: today's visits as a compact timeline with a live "now" line (device clock, only when the device's date is the business's today), the next visit counting down, hover actions (job, call, Maps), tomorrow folded into one line. Beside it the activity feed: who did what, grouped Today / Yesterday / Earlier, filter chips, times worked out in the browser (shimmer until mounted, so server and device time zones can't clash). Data entry never gets money lines (filtered on the server). Demo data includes a believable recent history (DB_VERSION 3).
- Monthly goal ring (admin overview, chart header): this month's revenue against `settings.monthlyGoal` (default $30,000, changed in place). Turns gold with a soft glow when reached.
- Fully paid invoices show a "PAID" stamp; it lands with an animation the first time a browser sees it (localStorage), then sits still. Recording the last payment says "Invoice … paid in full".
- Job status on the job page is a one-tap picker: the new status shows at once and the save runs behind it; a refusal puts it back and the toast explains.
- Drafts: ActionForm's `draft` prop keeps typed values in localStorage until saved (customer, unit, expense and technician forms). Only plain-input forms; forms driven by React state (jobs, appointments, invoices) are left out because restoring could desync them.
- Recently viewed: customer, job, invoice and unit pages record themselves in localStorage (labels only, no money); the empty search box lists them (arrow keys + Enter).
- Logo: SVG + live text after the client's logo (blue cooling swoosh, red heating flame). Flame flickers softly; on hover the mark tilts and a shine sweeps across the name.
- Errors and connection: one looping "fan scene" (pure SVG/CSS) in moods calm / slow / offline / error / lost. Page errors and 404 say what happened and how to fix it; a pill at the top shows offline, a save taking over 7 s, and "back online"; the loading skeleton adds a "taking longer than usual" note after 4 s.
- Page heading (TopBar): eyebrow line, big greeting title, then subtitle and fact chips on one line. Customer rows end in an arrow (opens the detail panel); list pages show a count chip ("3 of 7 customers") after the filters.
- Fit and responsive: on screens 1101px+ wide the overview's first screen (heading, range, KPI boxes, charts) ends at the bottom of the window. `FitToWindow` measures where the charts row starts and gives it the height left (260-560px; CSS guesses first), and the revenue chart draws at its measured pixel size so labels stay readable. KPI boxes stay four across down to 1100px. Below 1100px the charts stack; below 900px the sidebar becomes a top bar with a sideways-scrolling menu; below 560px everything is one column and wide tables and the chart scroll inside their card. Checked with headless Chrome at 1920x960, 1526x737, 1366x657, 1280x800, 1180x720, 1024x700, 768x1000 and 390x844: no page scrolls sideways.
- Clickable rows: `RecordsTable`'s `rowHref` makes the whole row open its page (Ctrl+click = new tab; clicks on links, buttons and fields inside are left alone; hovering prefetches) and adds the `RowArrow` chevron at the end. Used on jobs, appointments, invoices and inventory (only for users who can edit units); customers use the same arrow for their side panel.
- Page heading: the search box and bell sit at the top right, level with the title, not with the fact chips.
- Inputs share one style (end of `globals.css`, variables `--in-*`): tinted field that turns white with a green ring on focus, label turns green while typing, own dropdown arrow, magnifier in search boxes, red only after a field was used wrongly (`:user-invalid`), no number spinners, autofill kept in our colours, checkboxes as chips, styled file picker. Change the look there, not per form.
- Entry pages (new/edit job, appointment, customer, unit, invoice, expense) share one system: `PageHeader crumbs` (breadcrumb instead of the eyebrow), numbered `Section`s on the left, and a sticky live summary on the right that holds the save button. Pass `summary={(values) => ...}` to `ActionForm`: it switches to the entry layout and re-renders the summary from the form's own fields on every change (state-driven parts read from React state). Ctrl/Cmd+Enter saves any form; forms with `draft` show "Draft saved" under the button. Controls live in `components/forms/controls.tsx` (CustomerPicker, Choices as tiles/pills/chips, DatePick, MoneyInput, SumRow). Flame orange (`--accent`) only for the save button, the active section number and totals. Below 1100px the summary sits under the form.
- Customer search shows last service and, for admins only, unpaid balance (`customerChoices(withMoney)`); unit cost, price and margin on the job form are sent only to admins (`jobFormOptions(job, withMoney)`). "Service provided/needed" is optional: blank uses the service type. Expenses are added on `/expenses/new` (summary shows the effect on this month's profit). Toasts can carry a follow-up `link` (customer saved → "New job for them →").
- Dark theme: a switch above the user box in the sidebar (icon only on small screens). The new theme wipes across the screen in a circle growing from the switch (View Transitions API, ~0.75 s); without browser support or with reduced motion it switches at once. The choice is kept in localStorage and applied by an inline script in `app/layout.tsx` before the first paint (no light flash). Dark colours come from `scripts/theme.mjs` (by role: backgrounds darken, text lightens, borders darken, chart paint by lightness), with `OVERRIDES` for hand-picked values, `KEEP` for rules that never change (logo, the switch) and a small hand-written `html[data-theme=dark]` block for what the formula cannot guess (sidebar, gradient text). Printing always uses the light colours. Dark buttons (#163029) turn green in dark mode so they still stand out.
- Sidebar is sticky at full window height on screens 901px+ (the menu scrolls inside it if the window is short), so the theme switch and Log out are visible on every page.
- Security headers on every response (`next.config.mjs`): no framing (X-Frame-Options + frame-ancestors), nosniff, strict referrer, no camera/mic/location, HSTS. The Toaster only follows toast links that start with a single `/`, because the toast cookie is script-writable. Reviewed: every server action goes through `run()` with the right permission; undo re-checks the permission of what it undoes; sessions are HMAC-signed and httpOnly; Next checks Origin on server actions. Open risks: demo mode shows admin logins publicly (set `DATABASE_URL` before real data), the per-user login lock can be triggered by anyone who knows a username (add IP limits or Vercel firewall rules when hosting for real).
- No browser pop-ups: `askConfirm()` (`components/ui/ConfirmDialog.tsx`, host mounted in the root layout) shows the app's own dialog. `ActionForm confirm="Question? Explanation."` uses it: the text before the first `?` is the title, the button says the submit label, and delete/remove/cancel wording makes it red. Never use `window.confirm`.
- Back button: `PageHeader back={{href,label}}` shows "‹ Label" above the title; pages with `crumbs` get an icon-only one to the nearest linked crumb. It goes back in history when the tab came from inside the app (keeps list filters), otherwise to `href` (`BackButton`, `NavWatch` in the sidebar counts page changes).
- Sidebar: every menu entry has a line icon (`NavIcon`). The round arrow on its edge collapses it to icons only (76px, names on hover), kept in localStorage and applied before paint by the inline script in `app/layout.tsx` (`data-sb=mini` on `<html>`). Phones keep the top bar.
- Scrollbars: thin rounded green-grey thumb without a track (WebKit pseudo-elements; Firefox uses `scrollbar-color`).
