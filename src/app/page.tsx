import type { Metadata } from "next";
import { ActiveFilters } from "@/components/active-filters";
import { CategoryRevenue } from "@/components/category-revenue";
import { FilterBar } from "@/components/filter-bar";
import { KpiCard } from "@/components/kpi-card";
import { OrderHeatmap } from "@/components/order-heatmap";
import { OrdersByChannelChart } from "@/components/orders-by-channel-chart";
import { OrdersTable } from "@/components/orders-table";
import { RevenueByMonthChart } from "@/components/revenue-by-month-chart";
import {
  buildCategoryRevenue,
  buildHeatmap,
  buildOrdersByChannel,
  buildRevenueByMonth,
} from "@/lib/domain/charts";
import { resolveDateRange } from "@/lib/domain/dates";
import { describeComparison, formatInteger } from "@/lib/domain/format";
import {
  buildKpiCards,
  computeMetrics,
  countOrdersByStatus,
} from "@/lib/domain/metrics";
import {
  parseDashboardQuery,
  validateFilterOptions,
  type RawSearchParams,
} from "@/lib/domain/query";
import {
  filterTableOrders,
  getPagination,
  queryTableOrders,
} from "@/lib/domain/table";
import {
  selectOrdersForScope,
  timeSlotFromQuery,
} from "@/lib/domain/time";
import {
  getFilterOptions,
  getImportReport,
  getOrdersForPeriod,
} from "@/lib/server/orders";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sales overview | Harbor Goods",
  description:
    "Harbor Goods sales dashboard with period comparisons, category and channel breakdowns, an order heatmap, and a searchable orders table.",
};

interface PageProps {
  searchParams: Promise<RawSearchParams>;
}

export default async function DashboardPage({ searchParams }: PageProps) {
  const rawParams = await searchParams;
  const [options, importReport] = await Promise.all([
    getFilterOptions(),
    getImportReport(),
  ]);
  const query = validateFilterOptions(parseDashboardQuery(rawParams), options);
  const range = resolveDateRange(query.from, query.to);
  const comparison = describeComparison(range);
  const timeSlot = timeSlotFromQuery(query);

  // City is applied in the database. Channel, category and the weekday-hour
  // slot are applied in memory so each chart can leave out its own dimension
  // and keep showing every option while the cross-filter is active.
  const [currentBase, previousBase] = await Promise.all([
    getOrdersForPeriod(
      { channel: null, category: null, city: query.city },
      range,
      "current",
    ),
    getOrdersForPeriod(
      { channel: null, category: null, city: query.city },
      range,
      "previous",
    ),
  ]);

  const currentOrders = selectOrdersForScope(currentBase, {
    channel: query.channel,
    category: query.category,
    timeSlot,
  });
  const previousOrders = selectOrdersForScope(previousBase, {
    channel: query.channel,
    category: query.category,
    timeSlot,
  });
  const categoryScopeOrders = selectOrdersForScope(currentBase, {
    channel: query.channel,
    category: null,
    timeSlot,
  });
  const channelScopeOrders = selectOrdersForScope(currentBase, {
    channel: null,
    category: query.category,
    timeSlot,
  });
  const heatmapScopeOrders = selectOrdersForScope(currentBase, {
    channel: query.channel,
    category: query.category,
    timeSlot: null,
  });

  const currentMetrics = computeMetrics(currentOrders);
  const previousMetrics = computeMetrics(previousOrders);
  const kpiCards = buildKpiCards(
    currentMetrics,
    previousMetrics,
    comparison.previousLabel,
    comparison.currentLabel,
  );

  const revenueByMonth = buildRevenueByMonth(
    currentOrders,
    previousOrders,
    range,
  );
  const categoryRevenue = buildCategoryRevenue(categoryScopeOrders);
  const ordersByChannel = buildOrdersByChannel(channelScopeOrders, range);
  const heatmap = buildHeatmap(heatmapScopeOrders);

  const tableOrders = queryTableOrders(
    currentOrders,
    { q: query.q, status: query.status },
    query.sort,
    query.dir,
  );
  const statusCounts = countOrdersByStatus(
    filterTableOrders(currentOrders, { q: query.q, status: "all" }),
  );
  const pagination = getPagination(tableOrders.length, query.page);
  const visibleOrders = tableOrders.slice(
    pagination.startIndex,
    pagination.endIndex,
  );

  return (
    <main className="page-shell">
      <div className="top-bar">
        <header className="page-header">
          <div className="page-title-group">
            <p className="eyebrow">Sales dashboard</p>
            <h1>Harbor Goods sales</h1>
          </div>
          <p className="header-note">
            Revenue and order trends for the selected period, compared with the
            same number of days immediately before it. All times are India time.
          </p>
        </header>

        <FilterBar query={query} options={options} />
      </div>

      <ActiveFilters query={query} />

      <div className="comparison-bar" role="note" aria-label="Period comparison">
        <p className="comparison-item">
          <span className="comparison-label">Selected period</span>
          <strong>{comparison.currentLabel}</strong>
        </p>
        <p className="comparison-item">
          <span className="comparison-vs">vs</span>
          <span className="comparison-label">
            {comparison.days === 1
              ? "previous day"
              : `previous ${comparison.days} days`}
          </span>
          <strong>{comparison.previousLabel}</strong>
          {comparison.previousInDataset ? null : (
            <span className="comparison-outside">
              No earlier data in the dataset
            </span>
          )}
        </p>
      </div>

      <section className="kpi-grid" aria-label="Sales summary">
        {kpiCards.map((card, index) => (
          <KpiCard key={card.key} card={card} featured={index === 0} />
        ))}
      </section>

      <div className="chart-grid chart-grid--primary">
        <section
          className="panel chart-panel chart-panel--wide"
          aria-labelledby="revenue-month-title"
        >
          <div className="panel-heading">
            <h2 id="revenue-month-title">Revenue by month</h2>
            <p>
              Delivered and shipped revenue. Previous period:{" "}
              {comparison.previousInDataset
                ? comparison.previousLabel
                : "none in the dataset"}
              .
            </p>
          </div>
          <RevenueByMonthChart data={revenueByMonth} comparison={comparison} />
        </section>

        <section className="panel chart-panel" aria-labelledby="category-title">
          <div className="panel-heading">
            <h2 id="category-title">Revenue by category</h2>
            <p>Delivered and shipped orders. Select a bar to filter the dashboard.</p>
          </div>
          <CategoryRevenue
            data={categoryRevenue}
            query={query}
            activeCategory={query.category}
          />
        </section>
      </div>

      <div className="chart-grid chart-grid--secondary">
        <section className="panel chart-panel" aria-labelledby="channel-title">
          <div className="panel-heading">
            <h2 id="channel-title">Orders by channel</h2>
            <p>
              Delivered and shipped orders each month. Select a legend item or
              bar segment to filter the dashboard.
            </p>
          </div>
          <OrdersByChannelChart
            data={ordersByChannel}
            query={query}
            activeChannel={query.channel}
          />
        </section>

        <section className="panel chart-panel" aria-labelledby="heatmap-title">
          <div className="panel-heading">
            <h2 id="heatmap-title">When people order</h2>
            <p>
              Delivered and shipped orders by weekday and hour, India time.
              Select a square to filter the dashboard.
            </p>
          </div>
          <OrderHeatmap
            data={heatmap}
            query={query}
            activeSlot={timeSlot}
          />
        </section>
      </div>

      <OrdersTable
        query={query}
        pagination={pagination}
        rows={visibleOrders}
        statusCounts={statusCounts}
        scopeCount={currentOrders.length}
        kpiOrderCount={currentMetrics.orders}
      />

      <footer className="page-footer">
        <p>
          Source: orders.csv.{" "}
          {importReport
            ? `${formatInteger(importReport.duplicateRows)} identical duplicate ${
                importReport.duplicateRows === 1 ? "row was" : "rows were"
              } removed during import; ${formatInteger(
                importReport.blankCityOrders,
              )} ${
                importReport.blankCityOrders === 1 ? "order has" : "orders have"
              } no city and can be found under Unknown.`
            : "Exact duplicate rows were removed during import; orders without a city can be found under Unknown."}
        </p>
        <p>Amounts are in Indian rupees. Dates and times are shown as supplied.</p>
      </footer>
    </main>
  );
}
