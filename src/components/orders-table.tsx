import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  SearchX,
} from "lucide-react";
import {
  formatCalendarDate,
  formatInteger,
  formatOrderDateTime,
  formatRupees,
} from "@/lib/domain/format";
import type { StatusCounts } from "@/lib/domain/metrics";
import { buildDashboardHref } from "@/lib/domain/query";
import type { Pagination } from "@/lib/domain/table";
import {
  ORDER_STATUSES,
  type DashboardQuery,
  type Order,
  type OrderStatus,
  type SortDirection,
  type SortKey,
} from "@/lib/domain/types";
import { OrderPagination } from "./pagination";
import { TableControls } from "./table-controls";

interface OrdersTableProps {
  query: DashboardQuery;
  pagination: Pagination;
  rows: Order[];
  statusCounts: StatusCounts;
  scopeCount: number;
  kpiOrderCount: number;
}

const COLUMNS: Array<{
  key: SortKey;
  label: string;
  align?: "right";
}> = [
  { key: "order", label: "Order" },
  { key: "ordered", label: "Ordered" },
  { key: "channel", label: "Channel" },
  { key: "category", label: "Category" },
  { key: "city", label: "City" },
  { key: "units", label: "Units", align: "right" },
  { key: "amount", label: "Amount", align: "right" },
  { key: "status", label: "Status" },
  { key: "delivered", label: "Delivered" },
];

const FIRST_DIRECTION: Record<SortKey, SortDirection> = {
  ordered: "desc",
  delivered: "desc",
  amount: "desc",
  units: "desc",
  order: "asc",
  channel: "asc",
  category: "asc",
  city: "asc",
  status: "asc",
};

const STATUS_PILLS: Array<OrderStatus | "all"> = ["all", ...ORDER_STATUSES];

function SortHeader({
  column,
  query,
}: {
  column: (typeof COLUMNS)[number];
  query: DashboardQuery;
}) {
  const active = query.sort === column.key;
  const nextDirection = active
    ? query.dir === "asc"
      ? "desc"
      : "asc"
    : FIRST_DIRECTION[column.key];
  const href = buildDashboardHref(
    query,
    { sort: column.key, dir: nextDirection },
    { resetPage: true },
  );

  return (
    <th
      scope="col"
      className={column.align === "right" ? "is-right" : undefined}
      aria-sort={
        active ? (query.dir === "asc" ? "ascending" : "descending") : "none"
      }
    >
      <Link
        className={`sort-link${active ? " is-active" : ""}`}
        href={href}
        scroll={false}
        title={`Sort by ${column.label.toLowerCase()} ${nextDirection === "asc" ? "ascending" : "descending"}`}
      >
        {column.label}
        {active ? (
          query.dir === "asc" ? (
            <ArrowUp size={13} strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <ArrowDown size={13} strokeWidth={2.4} aria-hidden="true" />
          )
        ) : (
          <ChevronsUpDown
            className="sort-idle-icon"
            size={13}
            strokeWidth={2}
            aria-hidden="true"
          />
        )}
      </Link>
    </th>
  );
}

export function OrdersTable({
  query,
  pagination,
  rows,
  statusCounts,
  scopeCount,
  kpiOrderCount,
}: OrdersTableProps) {
  const hasMatches = pagination.totalItems > 0;
  const tableFilterActive = query.q !== "" || query.status !== "all";
  const clearTableHref = buildDashboardHref(
    query,
    { q: "", status: "all" },
    { resetPage: true },
  );
  const countLabel =
    pagination.totalItems === 1
      ? "Showing 1 of 1 order"
      : `Showing ${formatInteger(pagination.startIndex + 1)}-${formatInteger(
          pagination.endIndex,
        )} of ${formatInteger(pagination.totalItems)} orders`;
  const countScope =
    query.status === "all"
      ? "all statuses; the Orders KPI counts Delivered + Shipped only"
      : `${query.status} orders only`;

  return (
    <section className="panel orders-panel" aria-labelledby="orders-title">
      <div className="orders-head">
        <div className="panel-heading">
          <h2 id="orders-title">Orders</h2>
          <p>Every order in the selection, whatever its status.</p>
          <p className="scope-note">
            This table lists all statuses. The Orders KPI counts Delivered +
            Shipped only: <strong>{formatInteger(kpiOrderCount)}</strong> of{" "}
            {formatInteger(scopeCount)} orders in this selection.
          </p>
        </div>
        <TableControls
          key={query.q}
          query={query}
          matchingCount={pagination.totalItems}
        />
      </div>

      <div
        className="status-pills"
        role="group"
        aria-label="Quick status filter for the orders table"
      >
        <span className="status-pills-label">Status</span>
        {STATUS_PILLS.map((status) => {
          const value = status === "all" ? "all" : status;
          const isActive = query.status === value;
          const nextStatus = isActive && value !== "all" ? "all" : value;
          const href = buildDashboardHref(
            query,
            { status: nextStatus },
            { resetPage: true },
          );
          const count =
            value === "all" ? statusCounts.all : statusCounts[value];

          return (
            <Link
              key={value}
              className={`status-pill-link status-pill-link--${value.toLowerCase()}${
                isActive ? " is-active" : ""
              }${count === 0 ? " is-empty" : ""}`}
              href={href}
              scroll={false}
              aria-current={isActive ? "true" : undefined}
              title={
                isActive && value !== "all"
                  ? `Clear the ${status} status filter`
                  : `Show ${value === "all" ? "orders of every status" : `${status} orders`} (${formatInteger(count)} matching the current search)`
              }
            >
              {value === "all" ? "All" : status}
              <span className="pill-count">{formatInteger(count)}</span>
            </Link>
          );
        })}
      </div>

      {hasMatches ? (
        <>
          <div
            className="table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Orders table, scroll horizontally if needed"
          >
            <table className="orders-table">
              <caption className="sr-only">
                Orders matching the current dashboard filters
              </caption>
              <thead>
                <tr>
                  {COLUMNS.map((column) => (
                    <SortHeader key={column.key} column={column} query={query} />
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((order) => (
                  <tr key={order.orderId}>
                    <td className="cell-order">{order.orderId}</td>
                    <td>{formatOrderDateTime(order.orderedAt)}</td>
                    <td>{order.channel}</td>
                    <td>{order.category}</td>
                    <td>
                      {order.city ?? (
                        <span className="cell-missing">Not recorded</span>
                      )}
                    </td>
                    <td className="is-right">{formatInteger(order.units)}</td>
                    <td className="is-right cell-amount">
                      {formatRupees(order.amountInr)}
                    </td>
                    <td>
                      <span
                        className={`status-pill status-pill--${order.status.toLowerCase()}`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td>
                      {order.deliveredOn ? (
                        formatCalendarDate(order.deliveredOn)
                      ) : (
                        <span
                          className="cell-missing"
                          aria-label="No delivery date"
                        >
                          -
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="orders-foot">
            <p className="orders-count">
              {countLabel}
              <span className="orders-count-note">· {countScope}</span>
            </p>
            <OrderPagination query={query} pagination={pagination} />
          </div>
        </>
      ) : (
        <div className="table-empty" role="status">
          <span className="table-empty-icon" aria-hidden="true">
            <SearchX size={22} strokeWidth={1.8} />
          </span>
          <h3>No orders match this view</h3>
          <p>
            {tableFilterActive
              ? "Try a different order ID or status. The date range and dashboard filters are still applied, and Export CSV is disabled while there are no matches."
              : "There are no orders in the selected dates and dashboard filters. Widen the period or clear a chart filter to see rows."}
          </p>
          <Link
            className="button button--primary"
            href={tableFilterActive ? clearTableHref : "/"}
            scroll={false}
          >
            {tableFilterActive ? "Clear search and status" : "Reset all filters"}
          </Link>
        </div>
      )}
    </section>
  );
}
