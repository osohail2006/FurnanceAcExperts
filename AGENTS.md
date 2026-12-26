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
src/server/action.ts           run(permission, work): wrapper every action uses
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
- Whatever is passed to a `"use client"` component reaches the browser. Never pass prices, costs or invoices to it for users without `finance`.
- What each role may do is defined only in `lib/permissions.ts`.
- Pages and actions never import `server/store.ts`; only `server/data/*` does.
- List pages use `RecordsTable`; simple tables use `DataTable`; forms use `ActionForm` + `Field`.
- Dates are plain strings (`YYYY-MM-DD`, `YYYY-MM-DDTHH:mm`); use `lib/dates.ts`, not `new Date()`.
- Colours live in `globals.css`; status colours in `lib/status.ts`.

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
