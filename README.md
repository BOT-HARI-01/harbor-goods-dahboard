# Harbor Goods Sales Dashboard

A take-home sales dashboard for Harbor Goods, built with Next.js App Router, TypeScript, Prisma and PostgreSQL, deployed on Vercel with Supabase.

**Live demo:** https://harbor-goods-dashboard.vercel.app

The dashboard is server-rendered and fully URL-driven: every filter, chart cross-filter, table sort, search and page is shareable. It shows period-over-period KPIs, revenue and order charts, an interactive weekday-by-hour heatmap, a sortable orders table and a CSV export that follows the current view.

![Harbor Goods sales dashboard](docs/overview.png)

## Stack

- Next.js 16 (App Router, Server Components), React 19, TypeScript
- Prisma 6 with PostgreSQL (local Docker database, Supabase in production)
- Recharts for the line and stacked bar charts
- Plain CSS with custom properties; no UI kit or CSS framework
- Fraunces and Manrope from Google Fonts via `next/font`
- Lucide icons
- Vitest and `csv-parse` for tests and import parsing

## Run locally

### Prerequisites

- Node.js 20.9 or newer (developed on Node 24)
- Docker (or any PostgreSQL 14+ database)
- npm

### 1. Start PostgreSQL

```bash
docker run --name harbor-db \
  -e POSTGRES_USER=harbor \
  -e POSTGRES_PASSWORD=harbor \
  -e POSTGRES_DB=harbor_goods \
  -p 5433:5432 -d postgres:16-alpine
```

Both the user and password are `harbor` for this local container and match `.env.example`. They are local development credentials, not production ones. Port 5433 avoids clashing with a local Postgres on 5432. If the container already exists, run `docker start harbor-db`. If you change the port, update `DATABASE_URL` and `DIRECT_URL` in `.env` to match.

### 2. Configure the environment

```bash
cp .env.example .env
```

`.env.example` points at the Docker database above. `.env` is gitignored.

### 3. Install, migrate, import, run

```bash
npm install          # also generates the Prisma client
npm run db:deploy    # applies prisma/migrations
npm run db:seed      # imports data/orders.csv
npm run dev
```

Open http://localhost:3000.

The seed command prints a summary and is safe to rerun: it replaces the `orders` table contents with a fresh import. It reads `data/orders.csv`, which is committed so a fresh clone works.

## Deploy to Supabase and Vercel

The live demo at https://harbor-goods-dashboard.vercel.app runs on Vercel Functions in Tokyo (`hnd1`) against a Supabase PostgreSQL database in `ap-northeast-1`. These are the steps to reproduce that setup on your own accounts.

### 1. Supabase

1. Create a Supabase project.
2. In the project's database settings, copy the direct connection string (port 5432) and the transaction pooler connection string (port 6543).
3. Set these in `.env` locally or in Vercel's project environment variables:

```dotenv
# Transaction pooler, used by the app at runtime
DATABASE_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=5"

# Direct connection, used by Prisma migrations
DIRECT_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres"
```

`connection_limit=5` is intentional. The dashboard issues a few parallel reads per request (filter options, import report, current and previous orders), so a pool of 1 starved those reads and hit Prisma's 10-second pool timeout against the remote pooler. If your Supabase project is not in `ap-northeast-1`, also change the Vercel function region in `vercel.json`; it is set to `hnd1` (Tokyo) to sit beside the database used for this project.

4. Against the Supabase environment (from your machine, with `.env` pointed at Supabase), create the schema and seed once:

```bash
npm run db:deploy
npm run db:seed
```

`db:deploy` uses `DIRECT_URL` for migrations. `db:seed` replaces the `orders` table contents, so run it once or when you intend to reset the data.

### 2. Vercel

1. Push this repository to GitHub and import it in Vercel. The default build command (`next build`) and install command work; `postinstall` runs `prisma generate`. `vercel.json` sets the function region to `hnd1` (Tokyo) for the `ap-northeast-1` Supabase database.
2. Add `DATABASE_URL` and `DIRECT_URL` to the Vercel project for Production (and Preview/Development if needed). No other environment variables are required.
3. Deploy. The page and the export route are dynamic (`force-dynamic`) and query the database on each request, so no database connection is needed at build time.
4. Make sure step 1.4 above has been run for the production database before opening the live URL.

## What is in the dashboard

### Filters and comparison

- Period presets (`2026`, `2025`, `All dates`) and a custom from/to date range. The valid range is 1 Jan 2025 to 31 Dec 2026, the bounds of the data.
- Channel, category and city filters, including `Unknown` for orders with no city.
- The default view is 1 Jan to 31 Dec 2026. The previous period is the same number of days immediately before the selected range. For the default view that is 1 Jan to 31 Dec 2025.
- A comparison bar above the KPIs shows both windows, for example `Selected period 1 Jan - 31 Dec 2026 vs previous 365 days 1 Jan - 31 Dec 2025`. The KPI notes and line chart legend, panel subtitle, tooltip and data table repeat the exact previous window so the comparison is clear without opening a tooltip.
- If the previous window falls entirely before the imported data, the comparison bar and chart say so and the KPIs show `No prior-period data`.
- Every active filter appears as a removable chip under the top bar. `Clear all` and `Reset filters` return to the default view.

### Cross-filtering

The category bars, channel legend and channel bar segments, and non-empty heatmap squares are interactive:

- Select a category bar to filter the dashboard by that category. The category chart keeps showing all categories (it leaves its own dimension unfiltered) and highlights the selected bar, so the view never collapses to one bar. Select it again to clear it.
- Select a channel legend item or a stacked bar segment to filter by that channel. The channel chart leaves its own dimension unfiltered, dims other channels and highlights the selected one. Select it again to clear it.
- Select a heatmap square to filter by that weekday and hour (`weekday` and `hour` in the URL, Monday = 0). The heatmap keeps plotting the full grid and marks the selected square. Select it again to clear it. Only squares with at least one order are buttons; empty squares still show a tooltip.
- The KPIs, revenue line chart, orders table and CSV export always use the full combination of active filters. When one dimension is filtered, its own chart excludes only that dimension so you can switch selections in place.

### KPIs

All five cards compare the selected period with the previous period. Deltas and notes use the exact previous date window.

| Card | Definition |
| --- | --- |
| Revenue | Sum of `amount_inr` for Delivered and Shipped orders |
| Orders | Count of Delivered and Shipped orders |
| Average order value | Revenue divided by Delivered and Shipped orders |
| Return rate | Returned divided by Delivered plus Returned orders |
| Average delivery time | Mean calendar days from `ordered_at` to `delivered_on`, for orders with a delivery date |

Notes on the delta calculation:

- Revenue, Orders and Average order value show a relative percentage change.
- Return rate shows a percentage-point change.
- Average delivery time shows the change in days.
- Percentage-point and day deltas subtract the one-decimal headline values, so the displayed change always agrees with the two numbers a reader sees (for example `9.2%` versus `8.7%` is `+0.5 pts`).
- When the previous value is missing or zero, the card shows `No prior-period data`. Null current values (for example no delivered orders in a tiny selection) are shown as `-` with an explanatory note.

Every KPI card has an info button next to its title. Hovering or focusing it opens a calculation popover with the formula, the exact values behind both periods and the arithmetic behind the displayed change. For example, the default view opens Average delivery time as:

- `1 Jan - 31 Dec 2026`: 13,155 total delivery days / 3,904 orders with a delivery date = 3.3696 days (shown as 3.4 days)
- `1 Jan - 31 Dec 2025`: 9,654 total delivery days / 2,831 orders with a delivery date = 3.4101 days (shown as 3.4 days)
- Change shown: `0.0 days`, because the delta subtracts the rounded headline values (`3.4 - 3.4 = 0.0 days`). The unrounded difference is `-0.0405 days`, about 58 minutes faster, which rounds to no visible change at one decimal place.

Other cards show the same level of detail: revenue totals and order counts, the Delivered and Shipped split, average order value with the exact division result, and return rate with the Returned and Delivered + Returned counts. If a period has no orders or no relevant sample, the popover says so instead of showing invented zeros or divisions.

### Charts

- **Revenue by month**: Delivered and Shipped revenue for each calendar month in the selected range, with the previous period drawn on the same month axis by day offset. This keeps the lines aligned even when the selected range does not start on the first of a month or spans two years.
- **Revenue by category**: Delivered and Shipped revenue by category, sorted descending, with each category's share of the plotted category revenue. Rows are links that toggle the category filter.
- **Orders by channel**: Delivered and Shipped order counts by month stacked by channel. The tooltip shows exact counts and each channel's share of the month, plus the month's share of all plotted orders. Legend items and bar segments toggle the channel filter.
- **When people order**: a weekday by hour heatmap of Delivered and Shipped order counts, using the wall-clock India time supplied in the file. Hover or keyboard focus shows a tooltip with the exact count and share of plotted orders; the line above the grid repeats the same information. The color scale is relative to the busiest square in the current heatmap scope.
- Each chart has a `View chart data` disclosure with an accessible table (the heatmap's table is screen-reader only, since each square is individually labelled).

### Orders table

- Shows every order in the current selection, whatever its status, newest first by default. This is deliberately different from the Orders KPI and the charts, which count Delivered and Shipped only.
- To prevent that from looking like a bug, the table header includes a scope note with both numbers, the footer repeats the scope next to the row count, and the quick status pills show how the all-status total splits.
  - Default 2026 view: the table holds 4,202 orders; the Orders KPI counts 3,573 Delivered + Shipped orders.
- Columns: Order, Ordered, Channel, Category, City, Units, Amount, Status, Delivered. Every column is sortable via the header link; Amount, Status and Delivered are the most useful for review. Missing delivery dates always sort last.
- Status pills (`All`, `Delivered`, `Shipped`, `Returned`, `Cancelled`) show counts over the current dashboard selection and search, and toggle the status filter. They stay in sync with the status dropdown.
- Search matches an order ID substring, case-insensitively. Search applies on Enter or the search button. An unsubmitted draft is discarded as soon as any applied filter, status, sort or page changes, so the box never shows text that is not reflected in the table.
- Pagination shows 8 rows per page with a compact page list.
- When no rows match, the table shows an empty state with a button to clear the search and status, or to reset all filters if there are no table-specific filters. CSV export is disabled in that state.

### CSV export

- `Export CSV` downloads every row matching the current dashboard filters, chart cross-filters, search, status and sort order, not just the visible page. Page number is not part of the export.
- The CSV uses the source columns, a UTF-8 BOM and CRLF line endings, so it opens cleanly in Excel.
- Zero-match case: the button is disabled with a `No matching orders to export` tooltip. If `/api/export` is called directly with filters that match nothing, it returns a valid header-only CSV, status 200, and `X-Export-Count: 0`. Successful responses include `X-Export-Count` with the row count.

## Data notes and import rules

- Source file: `data/orders.csv` (7,246 data rows plus header).
- The seed imports 7,206 unique orders:
  - 40 exact duplicate rows are skipped, keeping the first occurrence.
  - 25 imported orders have a blank city. They are stored as `NULL`, displayed as `Not recorded`, and can be filtered with `Unknown`.
  - A repeated order ID with different values, or any invalid field (bad ID, bad date, unknown status, delivery before order, non-integer units or amount, missing channel or category), aborts the import with the row number.
- Order dates run from 1 Jan 2025 to 31 Dec 2026.
- The seed also upserts a one-row summary into `import_reports` (source rows, imported orders, duplicates skipped, orders with a blank city). The page footer reads the duplicate and blank-city counts from that row, so the copy shown to reviewers cannot drift from the imported file. If the row is missing, the footer falls back to wording without counts.
- `ordered_at` is stored as the supplied wall-clock India date and time, in UTC-shaped timestamp columns without timezone conversion. `delivered_on` is a calendar date. All display and grouping use those stored components, so the dashboard shows the same dates and times the CSV contains regardless of server timezone.
- Default 2026 view: 4,202 all-status orders, 3,573 Delivered + Shipped orders, and ₹1.61 Cr of Delivered + Shipped revenue.

## Tests and checks

```bash
npm run lint
npm run typecheck
npm test        # 7 test files, 79 tests
npm run build
```

Vitest runs 7 files and 79 tests, all under `tests/domain`. There are no end-to-end test files. The Vitest suite covers the pure domain layer:

- `tests/domain/import.test.ts`: CSV validation, exact duplicate handling, conflicting duplicates, blank cities, summary numbers
- `tests/domain/metrics.test.ts`: KPI calculations, deltas, rounding, comparison labels, status counts, and the exact values and formulas shown in the KPI calculation popovers
- `tests/domain/charts.test.ts`: month buckets, previous-period day-offset mapping, category and channel aggregation, heatmap and axis scaling
- `tests/domain/table.test.ts`: search, status filter, every sort column, null delivery ordering, pagination, CSV escaping and zero-match export
- `tests/domain/query.test.ts`: URL parsing and validation, filter validation, href building, active filter chips, presets, active view detection
- `tests/domain/time.test.ts`: weekday and hour helpers, slot validation, slot filtering, combined chart scopes
- `tests/domain/format.test.ts`: INR formatting, percentages, shares, date range labels, comparison descriptions

Browser behavior was checked manually in Chrome through Chrome DevTools automation at 1366, 1440, 1920 and 390 px widths, against the dev server, a local production build and the live Vercel deployment. Checked flows include each chart cross-filter and toggle-off, active chips and reset, status pills and dropdown sync, sorting on Amount, Status and Delivered, zero-match search, filtered and zero-match export responses, the 2025 and All dates comparison states, and the KPI calculation popovers on hover and keyboard focus at desktop and mobile widths. There is no Playwright dependency.

## Key decisions

1. **Small pure domain layer, thin UI.** Calculations, parsing, sorting, metrics and chart data builders live in `src/lib/domain/*` as plain TypeScript functions. React components receive already-computed props. This keeps the tricky logic unit-testable without a DOM and makes the page component mostly wiring.
2. **URL as the single source of truth.** `parseDashboardQuery` converts untrusted search params into a complete, validated query; `buildDashboardHref` and `buildExportHref` serialize it back. Page navigation, chart clicks, table sorting, pagination and export all go through the same helpers, so the view is shareable and back/forward works.
3. **Server rendering with dynamic database reads.** The page is a Server Component with `force-dynamic`. Prisma fetches the current and previous base periods once (only the city filter is applied in SQL), then in-memory scopes derive each chart. A client-only dashboard would duplicate aggregation logic and ship more code; a fully SQL-aggregated dashboard would need many extra queries for the "leave out this chart's own dimension" behavior.
4. **Own-dimension exclusion for cross-filtering.** Category, channel and time-slot filters are applied in memory through `selectOrdersForScope`, so each chart can leave out its own dimension while KPIs, table and export use the full selection. This is simple and fast for 7k rows; see limitations for the scaling caveat.
5. **Period comparison is equal-length and immediately preceding.** This is the usual "previous period" definition and is deterministic for arbitrary custom ranges. Mapping previous-period days by offset keeps the monthly lines aligned.
6. **Deliberate metric definitions.** Revenue counts Delivered and Shipped only, return rate uses Delivered + Returned as its denominator, and delivery time uses calendar-day differences. These are stated in the table above and in each KPI calculation popover, which also shows the exact inputs and arithmetic so a reader can audit any headline number on hover or keyboard focus.
7. **Table and KPI difference is made explicit, not hidden.** The table lists all statuses because reviewers need to see returned and cancelled orders. The scope note, footer suffix and status pills explain the 4,202 versus 3,573 difference in the default view everywhere the count appears.
8. **Defensive parsing at the edges.** Invalid dates fall back to the default range, unknown filter values are dropped against database options, invalid weekday/hour pairs fall back to no time filter, and page numbers are clamped. The import is strict rather than silently repairing bad rows.
9. **No UI framework.** Plain CSS keeps the bundle small and gives full control over the 1366 px top bar and responsive layout. No generated SVGs, emoji or em dashes in the interface.
10. **Prisma migrations committed.** A fresh clone applies `prisma/migrations` with `prisma migrate deploy`; the seed reads the committed CSV. `postinstall` generates the client so Vercel needs no custom build command.

## Limitations and possible next steps

- **Fixed dataset and no admin UI.** Data comes from `data/orders.csv` via the seed command. There is no upload, edit or incremental sync, and rerunning the seed replaces all orders. The date bounds are fixed to 2025-01-01 through 2026-12-31.
- **Read-only and unauthenticated.** There is no login, role handling or rate limiting. Anyone with the URL can view orders and download the CSV. Real deployment would need auth and possibly signed export URLs.
- **App-level data volume assumption.** The app loads every matching order for the current and previous periods into memory per request. That is fast for 7,206 rows and keeps the cross-filter behavior simple, but at hundreds of thousands of rows it should move to SQL aggregation per chart, server-side pagination and caching.
- **Zero previous values.** When the previous period exists but a metric's previous value is zero or undefined (for example zero revenue), the delta cannot be shown as a percentage, so the card reads `No prior-period data`. The calculation popover explains that the previous value is zero, but the card note itself does not yet distinguish "no data" from "zero in previous period".
- **Synchronous CSV export.** The export builds the file in memory and returns it in one response. Fine for the dataset size; streaming would be better for very large selections.
- **Heatmap scope.** The heatmap shows weekday and hour of ordering for Delivered and Shipped orders only, with a 7 by 24 grid and relative color bins. It does not weight by revenue or account for seasonality beyond the selected date range.
- **Timezone handling.** Timestamps are treated as the wall-clock India time supplied in the CSV and never converted between zones. That matches the brief and is stated in the UI; supporting users in other time zones would need an explicit timezone model.
- **Chart accessibility.** Category rows, channel legend buttons and non-empty heatmap squares are real links or buttons and keyboard operable. Bar segment clicks and hover tooltips are pointer interactions; the legend buttons, readout line and hidden data tables provide keyboard and screen-reader equivalents.
- **No automated browser tests.** Per the constraint for this project, Playwright was not added. The domain logic has 79 unit tests; UI flows were verified manually with Chrome DevTools.

## AI tools and templates used

### Tools, starter and assets

- **Agent and model:** OpenCode with the DeepSeek V4.1 Flash model. No other AI agents were used for the work described here.
- **Starter template:** the official `create-next-app` starter for Next.js 16 with TypeScript, ESLint, App Router, `src/` directory and the `@/*` import alias. No dashboard templates, UI kits, shadcn components or copied demo apps were used.
- **Libraries and assets:** Next.js, React, Prisma, Recharts, lucide-react, csv-parse, Vitest, and the Fraunces and Manrope fonts through `next/font/google`. The dataset `data/orders.csv` was supplied with the assessment. `docs/overview.png` is a screenshot of the running app.
- **Tooling:** Chrome DevTools automation was used for manual browser verification, along with the Prisma CLI, Docker, npm and the Vercel CLI. No Playwright or other browser test framework was installed or used.

### Estimated contribution split

This is a rough estimate, not telemetry: about **80% AI-drafted implementation, boilerplate, tests and first-pass documentation**, and about **20% human direction, review, iteration, integration and verification**. The model drafted nearly every code file and paragraph in its first pass; my contribution was the brief, constraints, decisions and review passes that shaped and corrected that draft.

**My part (candidate)**

- Set the brief and constraints: Next.js App Router, TypeScript, Prisma, Supabase Postgres and Vercel; the supplied screenshots and CSV as the target; a full-width layout with reduced side margins; no emojis, em dashes or generated SVG decoration; and small checkpoint commits so the code stays explainable and editable by hand.
- Chose the iteration priorities: clickable cross-filters with a clear reset state, explicit comparison windows, table-versus-KPI reconciliation and status pills, exact count and share tooltips, zero-match CSV handling, stored import counts, and exact-input KPI calculation popovers. Drove the review passes that caught and fixed issues in earlier drafts, including stale unsubmitted table search drafts and the hardcoded duplicate-row count.
- Set the testing and deployment requirements: no Playwright, direct verification in Chrome through Chrome DevTools, a GitHub repository, a Supabase project and a live Vercel deployment. I own the final submission and can explain or edit each file in the interview.

**Model's part (OpenCode, DeepSeek V4.1 Flash)**

- Drafted the implementation: Prisma schema, migrations and seed; CSV validation; domain modules for dates, time slots, metrics, chart data, table sorting, URL state and CSV; server queries; the export route; React components; responsive CSS; and the Vitest suite.
- Executed the verification and deployment steps under my direction: lint, typecheck, tests, production build, Chrome DevTools sessions, Supabase migrations and seed, and the Vercel deployment.
- Drafted this README from the brief, the review notes and the implementation details, including the decisions, limitations and this attribution section.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript with `--noEmit` |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run db:generate` | Generate the Prisma client (also runs on `postinstall`) |
| `npm run db:deploy` | Apply committed migrations (`prisma migrate deploy`) |
| `npm run db:migrate` | Create and apply a new migration in development |
| `npm run db:seed` | Import `data/orders.csv` and replace the orders table |
| `npm run db:studio` | Open Prisma Studio |

## Code map for review

| Area | Files |
| --- | --- |
| URL state, hrefs, chips | `src/lib/domain/query.ts`, `src/lib/domain/types.ts` |
| Date range and previous period | `src/lib/domain/dates.ts`, `describeComparison` in `src/lib/domain/format.ts` |
| Weekday/hour slots and chart scopes | `src/lib/domain/time.ts` |
| Metrics and KPI cards | `src/lib/domain/metrics.ts` |
| Chart data builders | `src/lib/domain/charts.ts`, `src/lib/domain/constants.ts` |
| Table filter, sort, pagination | `src/lib/domain/table.ts` |
| CSV import and export | `src/lib/domain/import.ts`, `src/lib/domain/export.ts` |
| Database access | `src/lib/server/orders.ts` (including `getImportReport`), `src/lib/server/db.ts`, `prisma/schema.prisma`, `prisma/seed.ts`, `prisma/migrations` |
| Page composition | `src/app/page.tsx` |
| Filters and active chips | `src/components/filter-bar.tsx`, `src/components/active-filters.tsx` |
| Charts | `src/components/revenue-by-month-chart.tsx`, `category-revenue.tsx`, `orders-by-channel-chart.tsx`, `order-heatmap.tsx` |
| Table and controls | `src/components/orders-table.tsx`, `table-controls.tsx`, `pagination.tsx` |
| Export endpoint | `src/app/api/export/route.ts` |
| Styling | `src/app/globals.css`, fonts in `src/app/layout.tsx` |
| Tests | `tests/domain/*.test.ts`, `tests/helpers/orders.ts` |
