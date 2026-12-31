# Harbor Goods Sales Dashboard

Take-home assessment for Harbor Goods. A server-rendered sales dashboard built with Next.js 16 (App Router, TypeScript), Prisma 6 and PostgreSQL, with plain CSS and Recharts. It is deployed on Vercel with Supabase.

**Live demo:** https://harbor-goods-dashboard.vercel.app (no sign-in required)  
**Source:** https://github.com/BOT-HARI-01/harbor-goods-dahboard

![Harbor Goods sales dashboard](docs/overview.png)

## Run on a fresh copy

Prerequisites: Node.js 20.9 or newer (tested on Node 24), npm, and Docker (or any PostgreSQL 14+ database).

```bash
# 1. Start a local PostgreSQL 16 database on port 5433
docker run --name harbor-db \
  -e POSTGRES_USER=harbor \
  -e POSTGRES_PASSWORD=harbor \
  -e POSTGRES_DB=harbor_goods \
  -p 5433:5432 -d postgres:16-alpine

# 2. Configure the environment (points at the container above)
cp .env.example .env

# 3. Install, apply migrations, import the CSV, start
npm install          # also runs postinstall: prisma generate
npm run db:deploy    # applies prisma/migrations (uses DIRECT_URL)
npm run db:seed      # imports data/orders.csv and writes the import report
npm run dev          # http://localhost:3000
```

The Docker user, password and database (`harbor`, `harbor`, `harbor_goods`) are local development values only and match `.env.example`. Port 5433 avoids clashing with a local Postgres on 5432; if you change it, update `DATABASE_URL` and `DIRECT_URL` in `.env`. If the container already exists, use `docker start harbor-db`. The seed replaces the `orders` table contents and is safe to rerun. `.env` is gitignored.

## Live deployment (Supabase + Vercel)

The live demo runs on Vercel Functions in Tokyo (`hnd1`) against a Supabase PostgreSQL database in `ap-northeast-1`. To reproduce it:

1. **Create a Supabase project** and copy its direct connection string (port 5432) and transaction pooler connection string (port 6543). URL-encode special characters in the password (`&` as `%26`, `*` as `%2A`). Set these locally or in Vercel:

```dotenv
# Runtime: transaction pooler
DATABASE_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=5"

# Migrations: direct connection
DIRECT_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres"
```

`connection_limit=5` is deliberate: the page runs a few parallel reads per request, and a pool of 1 caused Prisma `P2024` pool timeouts against the remote pooler.

2. **Create the schema and seed once** with the Supabase environment active:

```bash
npm run db:deploy
npm run db:seed
```

3. **Deploy on Vercel.** Import the repository, add `DATABASE_URL` and `DIRECT_URL` to Production and Preview, and deploy. `postinstall` runs `prisma generate`; no database connection is needed at build time because the page and export route are dynamic.

`vercel.json` sets the function region to `hnd1` for the `ap-northeast-1` database; change it if your Supabase project is elsewhere. The current deployment was made with the Vercel CLI, so future pushes need either the Git integration connected in Vercel or `vercel --prod`.

## Brief checklist

What `BRIEF.pdf` asks for, and where this submission handles it.

| Brief requirement | This submission |
| --- | --- |
| Working dashboard matching the two supplied screenshots | Built and live. KPI values match the 2026 overview and Website + Bengaluru filtered screenshots (see Metric rules). |
| How the numbers work | Metric rules and display below defines all five metrics, previous period, chart and table scopes, Indian time and INR L/Cr formatting. |
| Managers can find out why | Cross-filtering, count and share tooltips, table search/sort/status pills and filtered CSV export. |
| GitHub repository + README with run steps, decisions, what does not work | Repository linked above; this file covers Run, Deploy, Main decisions and Known limitations. |
| Live link (optional); test accounts only if sign-in is needed | Live demo above; no sign-in and no test accounts are needed. |
| Demo video (optional, 3 to 5 minutes) | Not recorded. |
| Say which AI tools and templates were used | AI tools and templates used below. |
| Commit as you go and never commit passwords or API keys | Small checkpoint commits; `.env` is gitignored; deployment secrets are stored only in Vercel environment variables. |
| Without a live link, reviewers run the app from the README | Verified from a clean archive: `npm ci`, both migrations on an empty PostgreSQL 16 database, seed, lint, typecheck, tests and production build. |

## Metric rules and display

These rules match `BRIEF.pdf` and the supplied screenshots. The overview column is 1 Jan to 31 Dec 2026 with no filters; the filtered column is Website orders from Bengaluru over the same dates.

| Metric | How it is calculated | Overview 2026 | Website + Bengaluru |
| --- | --- | --- | --- |
| Revenue | Sum of `amount_inr` for Delivered and Shipped orders | ₹1.61 Cr | ₹15.7 L |
| Orders | Count of Delivered and Shipped orders | 3,573 | 326 |
| Average order value | Revenue divided by Orders | ₹4,495 | ₹4,830 |
| Return rate | Returned divided by (Delivered + Returned) | 9.2% | 9.0% |
| Average delivery time | Mean of `delivered_on` minus the date in `ordered_at`, in days, for orders with a delivery date | 3.4 days | 3.2 days |

**Chart and table scope.** All four charts and the KPI cards count Delivered and Shipped orders only. The Orders table shows every order, whatever its status. In the default 2026 view the table holds 4,202 orders while the Orders KPI counts 3,573 (3,543 Delivered + 30 Shipped; the remaining 361 Returned and 268 Cancelled make up the 4,202). The table header, footer and status pills state this in the UI so the difference is not mistaken for a bug.

**Previous period.** The comparison window is the same number of days immediately before the selected dates. Both exact windows are shown in the comparison bar above the KPIs, in each KPI note and calculation popover, and in the revenue chart legend, tooltip and data table. If the previous window falls before the imported data, the KPI notes read `No prior-period data` and the comparison bar says no earlier data exists in the dataset.

**Time and currency.** `ordered_at` is used as the supplied wall-clock time in Indian time and is never converted, so dates, weekday and hour stay the same regardless of server timezone. Amounts use Indian grouping and L/Cr units: ₹1 L is 1,00,000 and ₹1 Cr is 1,00,00,000 (for example ₹1.61 Cr = ₹1,60,62,400).

**Deltas and rounding.** Revenue, Orders and Average order value show relative percentage changes; Return rate shows percentage points; Average delivery time shows days. Percentage-point and day deltas subtract the one-decimal values shown on the cards so the change agrees with the two headline numbers. Each KPI card has an info button: hover or keyboard focus opens a popover with the formula, the exact inputs for both periods and the arithmetic. For example, in the default view average delivery time is 13,155 / 3,904 = 3.3696 days for 2026 and 9,654 / 2,831 = 3.4101 days for 2025. Both display as 3.4 days, so the shown change is 3.4 - 3.4 = 0.0 days, while the unrounded difference is -0.0405 days (about 58 minutes faster). The popover explains this on the card.

## What is on the dashboard

- **Filters and comparison.** Period presets (`2026`, `2025`, `All dates`), a custom date range within 1 Jan 2025 to 31 Dec 2026, and channel, category and city filters (blank cities are `Unknown`). All state lives in the URL. Active filters appear as removable chips under the top bar; `Clear all` and `Reset filters` return to the default view.
- **Cross-filtering.** Select a category bar, a channel legend item or bar segment, or a non-empty heatmap square to filter the rest of the dashboard; select it again to clear it. Each of those charts leaves its own dimension unfiltered while a filter is active, so it keeps showing all options and highlights the selection instead of collapsing. KPIs, the revenue line, table and export always use the full filter combination.
- **Charts.** Revenue by month (previous period mapped by day offset), revenue by category with share of category revenue, monthly orders stacked by channel, and a weekday by hour order heatmap. Tooltips show exact counts and percentage shares for the stacked bars and heatmap; every chart also has an accessible data table.
- **Orders table.** Lists every order in the current selection, newest first. Every column sorts, Amount/Status/Delivered are the main review columns, order ID search applies on Enter or the search button, and status pills toggle the status filter with counts for the current selection. Eight rows per page.
- **CSV export.** `Export CSV` downloads every row matching the current dashboard filters, chart cross-filters, search, status and sort, not just the visible page. With zero matches the button is disabled; calling `/api/export` directly returns a valid header-only CSV with `X-Export-Count: 0` (matching rows are counted in `X-Export-Count` on normal responses).

## Data notes

- Source: `data/orders.csv`, the supplied file (7,246 data rows plus header). The seed imports 7,206 unique orders from 1 Jan 2025 to 31 Dec 2026.
- 40 exact duplicate rows are skipped, keeping the first. 25 imported orders have a blank city, stored as `NULL`, shown as `Not recorded` and filterable as `Unknown`.
- A repeated order ID with different values, or an invalid field (bad ID, bad date, delivery before order, unknown status, non-integer units or amount, missing channel or category), aborts the import with the row number instead of silently repairing it.
- The seed also upserts one row in `import_reports` (source rows, imported orders, duplicates skipped, blank-city orders). The footer reads the duplicate and blank-city counts from that row, so the copy cannot drift from the imported file.

## Main decisions

1. **Server-rendered Next.js with URL as the single source of truth.** `parseDashboardQuery` validates untrusted URL parameters and `buildDashboardHref` / `buildExportHref` serialize state. Filters, chart clicks, sorting, pagination and export all use the same helpers, so views are shareable and back/forward works.
2. **Pure domain layer, thin UI.** Metric calculations, chart data, table sorting, CSV import/export and formatting live in `src/lib/domain/*` with no React or DOM dependency. Components receive computed props, and the tricky logic is covered by the Vitest suite without a browser.
3. **Database for period and city, in-memory scopes for cross-filters.** Prisma fetches the current and previous base periods (city in SQL), then `selectOrdersForScope` derives each view. That makes it easy for a chart to leave out its own dimension while everything else uses the full selection. It is fast at 7k rows; see limitations for the scaling caveat.
4. **Equal-length previous period, aligned monthly lines.** The previous window is deterministic for any custom date range. Previous-period revenue is mapped onto the selected month axis by day offset, so the two lines stay aligned even when the range does not start on the 1st or spans two years.
5. **Metric definitions in one place, inputs visible in the UI.** The rules table above is the single definition. The KPI calculation popovers expose the exact numbers and arithmetic behind every headline and delta.
6. **Strict import, predictable export.** Exact duplicates are dropped; conflicts and invalid rows fail loudly. Export follows the current view rather than the raw file, and zero-match API responses remain valid CSV.
7. **No UI kit or generated decoration.** Plain CSS, Recharts and Lucide icons only; Fraunces and Manrope via `next/font`. Charts and controls have keyboard-accessible equivalents and hidden data tables where needed.

## Known limitations

- **Fixed dataset, no admin UI.** Data comes from `data/orders.csv` via `npm run db:seed`; there is no upload, edit or incremental sync. Rerunning the seed replaces all orders. Dates are bounded to 2025-01-01 through 2026-12-31.
- **Read-only and unauthenticated.** There is no login, roles or rate limiting. Anyone with the URL can view orders and download the CSV; a real deployment would need auth and possibly signed export URLs.
- **In-memory data loading per request.** The app loads every matching order for the current and previous periods (7,206 rows for the default view) and computes views in memory. That is fine for this dataset; at hundreds of thousands of rows it should move to SQL aggregation, server-side pagination and caching. On Vercel the function runs in `hnd1` beside the Supabase database; local requests from another region pay the pooler round-trip cost.
- **Zero previous values.** When the previous value is zero or undefined, the card note still reads `No prior-period data`; the calculation popover explains that the previous value is zero, but the card note does not yet distinguish "no data" from "zero in previous period".
- **Synchronous CSV export.** The export builds the matching CSV in memory and returns it in one response. Fine here; streaming would be better for very large selections.
- **Heatmap scope.** The heatmap counts Delivered and Shipped orders (not revenue) in a 7 by 24 grid with color bins relative to the busiest square in the current heatmap scope.
- **Chart accessibility.** Category rows, channel legend buttons and non-empty heatmap squares are native links or buttons and keyboard operable. Bar segment clicks and hover tooltips are pointer interactions; the legend buttons, readout line and hidden data tables provide keyboard and screen-reader equivalents. Empty heatmap squares are not focusable because they cannot be selected.
- **No automated browser tests.** UI flows were verified manually with Chrome DevTools against dev, local production and the live Vercel deployment (see Checks and reference).

## AI tools and templates used

- **Tool and model:** OpenCode with the DeepSeek V4.1 Flash model. No other AI agents were used for the work described here.
- **Starter and assets:** the official `create-next-app` starter for Next.js 16 (TypeScript, ESLint, App Router, `src/`, `@/*` alias). `data/orders.csv` came with the brief; `docs/overview.png` is a screenshot of the running app. No dashboard templates, UI kits, shadcn components, tutorials or copied repositories were used. No Playwright or other browser test framework was installed.
- **Estimated split (rough, not telemetry):** about **80% AI-drafted implementation, boilerplate, tests and first-pass documentation**, and about **20% human direction, review, iteration, integration and verification**.
- **My part (candidate):** set the brief and constraints (stack, screenshots and CSV as the target, full-width layout with reduced side margins, no emojis, em dashes or generated SVGs, no Playwright, direct Chrome DevTools verification, small checkpoint commits). Chose the iteration priorities and review passes: cross-filtering with reset state, explicit comparison windows, table/KPI reconciliation and status pills, count and share tooltips, zero-match export handling, stored import counts and KPI calculation popovers; review notes caught stale unsubmitted table search drafts and the hardcoded duplicate count. Supplied the GitHub, Supabase and Vercel access, own the final submission, and can explain or edit each file in round 2.
- **Model's part (OpenCode, DeepSeek V4.1 Flash):** drafted the implementation (Prisma schema, migrations and seed; CSV validation; domain modules; server queries; export route; React components; CSS; Vitest suite) and this README, and executed the verification and deployment commands under my direction (lint, typecheck, tests, build, Chrome DevTools checks, Supabase migrations and seed, Vercel deployment).

## Checks and reference

```bash
npm run lint
npm run typecheck
npm test        # 7 test files, 79 tests, all in tests/domain
npm run build
```

There are no end-to-end test files. The Vitest suite covers CSV validation and import rules, KPI calculations and popover values, chart builders, table filtering/sorting/pagination/CSV serialization, URL parsing and active filter chips, time slots and formatting. Manual Chrome DevTools checks at 1366, 1440, 1920, 390 and 320 px widths covered each cross-filter and toggle-off, chips and reset, status pills and dropdown sync, sorting, zero-match search, filtered and zero-match export responses, 2025/All dates comparison states, and KPI calculation popovers on hover and focus at desktop and mobile widths.

Other scripts: `npm run start`, `npm run test:watch`, `npm run db:generate`, `npm run db:migrate`, `npm run db:studio`.

Compact code map:

- `src/lib/domain/`: pure logic. `query.ts` (URL state, hrefs, chips), `metrics.ts` (KPIs and popover values), `charts.ts`, `table.ts`, `time.ts` (weekday/hour slots and scopes), `import.ts`, `export.ts`, `dates.ts`, `format.ts`.
- `src/lib/server/`: Prisma client and queries (`getOrdersForPeriod`, `getFilterOptions`, `getImportReport`). `prisma/`: schema, two migrations and seed.
- `src/app/`: `page.tsx` (composition), `api/export/route.ts` (filtered CSV), `layout.tsx`, `loading.tsx`, `error.tsx`, `globals.css`.
- `src/components/`: `filter-bar.tsx`, `active-filters.tsx`, `kpi-card.tsx`, `revenue-by-month-chart.tsx`, `category-revenue.tsx`, `orders-by-channel-chart.tsx`, `order-heatmap.tsx`, `orders-table.tsx`, `table-controls.tsx`, `pagination.tsx`.
- `tests/`: `domain/*.test.ts` (7 files) and `helpers/orders.ts`.
- `docs/overview.png`, `vercel.json`, `.env.example`.
