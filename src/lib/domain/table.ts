import { PAGE_SIZE, UNKNOWN_CITY } from "./constants";
import type { Order, SortDirection, SortKey } from "./types";

export interface TableFilter {
  q: string;
  status: Order["status"] | "all";
}

export function filterTableOrders(orders: Order[], filter: TableFilter): Order[] {
  const needle = filter.q.trim().toLowerCase();

  return orders.filter((order) => {
    if (filter.status !== "all" && order.status !== filter.status) return false;
    if (!needle) return true;
    return order.orderId.toLowerCase().includes(needle);
  });
}

function sortValue(order: Order, key: SortKey): string | number | null {
  switch (key) {
    case "ordered":
      return order.orderedAt.getTime();
    case "order":
      return order.orderId;
    case "channel":
      return order.channel;
    case "category":
      return order.category;
    case "city":
      return order.city ?? UNKNOWN_CITY;
    case "units":
      return order.units;
    case "amount":
      return order.amountInr;
    case "status":
      return order.status;
    case "delivered":
      return order.deliveredOn ? order.deliveredOn.getTime() : null;
  }
}

function compareText(a: string, b: string): number {
  return a.localeCompare(b, "en", { sensitivity: "base" });
}

/** Sort a copy of the rows. Missing delivery dates always stay at the end. */
export function sortTableOrders(
  orders: Order[],
  sort: SortKey,
  direction: SortDirection,
): Order[] {
  const multiplier = direction === "asc" ? 1 : -1;

  return [...orders].sort((a, b) => {
    const aValue = sortValue(a, sort);
    const bValue = sortValue(b, sort);

    if (aValue === null && bValue === null) {
      return compareText(a.orderId, b.orderId);
    }
    if (aValue === null) return 1;
    if (bValue === null) return -1;

    let comparison: number;
    if (typeof aValue === "number" && typeof bValue === "number") {
      comparison = aValue - bValue;
    } else {
      comparison = compareText(String(aValue), String(bValue));
    }

    if (comparison !== 0) return comparison * multiplier;
    return compareText(a.orderId, b.orderId);
  });
}

export function queryTableOrders(
  orders: Order[],
  filter: TableFilter,
  sort: SortKey,
  direction: SortDirection,
): Order[] {
  return sortTableOrders(filterTableOrders(orders, filter), sort, direction);
}

export interface Pagination {
  page: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  pageSize: number;
  totalItems: number;
}

export function getPagination(
  totalItems: number,
  requestedPage: number,
  pageSize = PAGE_SIZE,
): Pagination {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(
    Math.max(Number.isFinite(requestedPage) ? Math.trunc(requestedPage) : 1, 1),
    totalPages,
  );
  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);

  return {
    page: safePage,
    totalPages,
    startIndex,
    endIndex,
    pageSize,
    totalItems,
  };
}

export type PageItem = number | "gap";

/** Compact page list such as 1 2 3 ... 525 or 1 ... 9 10 11 ... 525. */
export function getPageItems(currentPage: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set<number>([
    1,
    totalPages,
    currentPage - 1,
    currentPage,
    currentPage + 1,
  ]);

  if (currentPage <= 2) {
    pages.add(2);
    pages.add(3);
  }
  if (currentPage >= totalPages - 1) {
    pages.add(totalPages - 2);
    pages.add(totalPages - 1);
  }

  const sorted = Array.from(pages)
    .filter((page) => page >= 1 && page <= totalPages)
    .sort((a, b) => a - b);

  const items: PageItem[] = [];
  sorted.forEach((page, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined && page - previous > 1) items.push("gap");
    items.push(page);
  });

  return items;
}
