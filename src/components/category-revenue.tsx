import Link from "next/link";
import type { CategoryRevenuePoint } from "@/lib/domain/charts";
import {
  formatCompactRupees,
  formatRupees,
  formatShare,
} from "@/lib/domain/format";
import { buildDashboardHref } from "@/lib/domain/query";
import type { DashboardQuery } from "@/lib/domain/types";
import { EmptyChart } from "./empty-chart";

interface CategoryRevenueProps {
  data: CategoryRevenuePoint[];
  query: DashboardQuery;
  activeCategory: string | null;
}

export function CategoryRevenue({
  data,
  query,
  activeCategory,
}: CategoryRevenueProps) {
  if (data.length === 0) {
    return (
      <EmptyChart message="There are no delivered or shipped orders in this selection." />
    );
  }

  const highest = data[0]?.revenue ?? 0;
  const total = data.reduce((sum, row) => sum + row.revenue, 0);

  return (
    <div className="category-block">
      <ol
        className={`category-bars${activeCategory ? " has-selection" : ""}`}
        aria-label={`Revenue by category, total ${formatRupees(total)}. Select a category to filter the dashboard.`}
      >
        {data.map((row) => {
          const width = highest > 0 ? (row.revenue / highest) * 100 : 0;
          const isActive = activeCategory === row.category;
          const href = buildDashboardHref(
            query,
            { category: isActive ? null : row.category },
            { resetPage: true },
          );
          const share = formatShare(row.revenue, total);

          return (
            <li key={row.category}>
              <Link
                className={`category-row${isActive ? " is-active" : ""}`}
                href={href}
                scroll={false}
                aria-current={isActive ? "true" : undefined}
                title={`${row.category}: ${formatRupees(row.revenue)} (${share} of category revenue). ${
                  isActive
                    ? "Select again to clear this filter."
                    : "Select to filter the dashboard."
                }`}
              >
                <span className="category-name">{row.category}</span>
                <span className="category-track" aria-hidden="true">
                  <span
                    className="category-fill"
                    style={{ width: `${width}%` }}
                  />
                </span>
                <span className="category-amount">
                  {formatCompactRupees(row.revenue)}
                  <span className="category-share">{share}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="chart-footnote">
        Select a category to filter the dashboard. Based on Delivered and
        Shipped orders.
      </p>
    </div>
  );
}
