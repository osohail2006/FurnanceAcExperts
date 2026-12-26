# AGENTS.md — Furnace & AC Experts business manager

Living record of this project. **Any human or AI agent working here must read this first and update it after every change** (Status, Structure, Decision log).

## Purpose
Internal web app for a heating, cooling and generator service business: customers, service jobs, invoices and dues, appointments, technicians, and equipment stock with buy/sell profit. Priority: efficient and as simple as possible for the client. Scope will grow.

## Stack
Next.js 14 (App Router, server actions) · React 18 · TypeScript · plain CSS (`src/app/globals.css`). No extra packages. No database yet: dummy data in a local JSON file.

## Run
`npm install` then `npm run dev` (http://localhost:3000). `npm run build` for a production build; don't build while `npm run dev` is running (they share `.next`).
- Demo logins (shown on the login page in development): `admin / admin123`, `entry / entry123`.
- Data is saved in `.data/db.json` (git-ignored), created from `src/data/seed.ts` on first run. To reset: stop the server, delete that file, start again.

## Structure
```
src/app/layout.tsx, login/     root layout (loads the Plus Jakarta Sans font with next/font), login page
src/app/(app)/loading.tsx     skeleton shown while any signed-in page loads
src/app/(app)/                 all signed-in pages (the folder name is not in the URL); layout.tsx = Sidebar + page + Footer
  page.tsx                     Overview: AdminOverview or StaffOverview depending on role
  customers/ jobs/ appointments/ inventory/     both roles (stock without prices for data entry)
  invoices/ expenses/ profit/ technicians/      admin only
  search/                      results for the overview search box
src/actions/                   server actions: read + validate the form, call server/data, redirect
src/server/data/               ALL data access, one file per entity; reports.ts = revenue, profit, dues, chart figures
src/server/store.ts            temporary JSON storage (read / transaction / nextId)
src/server/auth.ts             session cookie, requirePage(permission)
src/server/action.ts           run(permission, work): wrapper every action uses
src/server/form.ts, errors.ts  form validation; UserError = message shown on the form
src/data/seed.ts               dummy data and demo logins
src/lib/                       pure helpers: billing (invoice maths), dates, schedule (clashes), permissions, status, format, range, calendar, names
src/config/                    business.ts (contact details, tax, payment terms, low stock level, time zone), nav.ts (menu)
src/components/ui/             DataTable, RecordsTable (search + filters + sorting), KpiCard, StatusPill, charts, PrintButton
src/components/forms/          ActionForm (form + error + saving state), Field, Options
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

## Connecting a database
1. Create a table for each array in the `Db` type in `server/store.ts` (invoice lines, payments and job parts become child tables).
2. Rewrite the function bodies in `src/server/data/*.ts`, keeping their names and return types. They are already async.
3. Each `transaction(...)` becomes a real DB transaction. `createInvoice` and `cancelInvoice` must stay all-or-nothing because they also change stock.
4. Move the business checks along with them, add a unique constraint on equipment serial, delete `store.ts`, and create real users in place of the demo ones.

Pages, components and actions should not need changes.

## Status
Working with dummy data: login and two roles, overview with date ranges, customers with service history, jobs with equipment used, invoices (tax, print/PDF, partial and full payments, dues, overdue, cancel), appointments (week board, technician availability), technicians, stock, expenses, equipment profit, search.
Serverless-safe login fallback added for read-only/deployment filesystems; authentication uses signed stateless cookies.
Workflow guards added: invoices only for Completed jobs; invoiced jobs can't change status; linked appointments are edited from the job and stay in step with it; jobs from appointments must match and can't use cancelled appointments; payment and expense dates checked; stock removal needs no buy price.
Checked in Chrome with an automated run of the main flows as both roles, plus phone width.
Speed and look pass: Plus Jakarta Sans is loaded and self-hosted with `next/font/google` (no extra package). Signed-in pages show a light loading skeleton, `staleTimes.dynamic = 60` keeps visited pages for 60 seconds, table filtering is deferred and memoised, the JSON save is compact, and the monthly report reads the data in one pass. Buttons, nav links, cards and table rows have short CSS transitions; motion turns off with `prefers-reduced-motion`. `npx tsc --noEmit` and `npm run build` passed. The login page and font CSS were checked on a production server; the signed-in pages were not viewed in a browser. Workflow guard changes checked with `npx tsc --noEmit` only.

## To do
Real database · Set `SESSION_SECRET` in the Vercel environment · User management and password change (users exist only in the seed) · Login attempt limit · Upgrade Next.js from 14.2.5 before hosting (security fixes) · Automatic Google Calendar sync · Email invoices · Maintenance plans · Technician phone view with checklist and signature · CSV/Excel import.

## Decision log
- Data entry sees customers, jobs (including each job's service charge), appointments and stock counts. No invoices, dues, revenue, expenses, buy/sell prices or profit. They can add and edit records, but not change stock.
- Revenue = invoices by issue date, before tax, cancelled excluded, whether or not paid. Expenses = buy price of equipment on those invoices + recorded expenses. Buying stock is not an expense until it is sold.
- Equipment is noted on the job but leaves stock when the invoice is generated. The invoice freezes the buy price, so later price changes don't alter past profit.
- One active invoice per job. Invoices aren't edited: cancel (stock returns) and generate again. An invoiced job can't be edited or cancelled.
- Restocking at a different price averages the buy price.
- Appointments can't overlap for one technician (checked in the form and again on the server). A technician who doesn't usually do the service is flagged, not blocked.
- Google Calendar: an "Add" link opens a pre-filled event; no API keys. It is not automatic sync.
- Tax defaults to 0% and the invoice contact details are blank until the client supplies them (`config/business.ts`).
- Inventory has no SKU, brand, category, location or warranty by client request; one serial number per item entry.
- Stock status: 0 = Out of stock, at or below `lowStockAt` (7) = Low stock.
- Overview follows the client's `src/app/dashboard.png`; Customers follows `src/app/customers.png`. The customer detail panel opens on row click; "Appliances at site" is left out on request.
- Profit page: the in-stock table shows expected profit = (sell − buy) × quantity and hides items with 0 stock; sold equipment has its own table with actual profit.
- The donut background circle needs `fill:none`; without it the centre fills black and hides the total.
- One font for the whole app: Plus Jakarta Sans, loaded by `next/font/google` and exposed as `--font-sans` on `<html>`. It is self-hosted at build time, so there is no runtime request to Google. Do not add a second font; it would add load.
- Navigation speed: `src/app/(app)/loading.tsx` gives instant feedback and lets Next prefetch the loading state. `experimental.staleTimes.dynamic` is 60 seconds so going back to a tab is instant. Server actions still call `revalidatePath("/", "layout")`, which clears this cache after every edit.
- Motion is CSS only, on opacity, transform, colour and shadow, with short durations. No animation library and no layout animations. `prefers-reduced-motion` turns them off.
- Only Completed jobs can be invoiced. A job with an active invoice can't be edited or change status; cancel the invoice first. The job page hides the status form and the invoice button until the job is Completed.
- A job created from an appointment must have the same customer and technician, and the appointment must not be cancelled. A linked appointment is changed only from its job; edits to the job update the appointment's details, date and status, and check for technician clashes.
- Payment dates can't be in the future or before the invoice issue date. Expense dates can't be in the future.
- Removing stock units doesn't need a buy price. The price is used only when adding units.
