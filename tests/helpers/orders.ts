import { readFileSync } from "node:fs";
import { join } from "node:path";
import { UNKNOWN_CITY } from "@/lib/domain/constants";
import { dayOf, parseDay, type DateRange } from "@/lib/domain/dates";
import { parseOrdersCsv } from "@/lib/domain/import";
import type { Order } from "@/lib/domain/types";

let cachedOrders: Order[] | null = null;

export function allOrders(): Order[] {
  if (!cachedOrders) {
    const csv = readFileSync(
      join(process.cwd(), "data", "orders.csv"),
      "utf8",
    );
    cachedOrders = parseOrdersCsv(csv).orders;
  }
  return cachedOrders;
}

export interface OrderFilters {
  channel?: string | null;
  category?: string | null;
  city?: string | null;
}

export function ordersForRange(
  orders: Order[],
  from: string,
  to: string,
  filters: OrderFilters = {},
): Order[] {
  const start = parseDay(from);
  const end = parseDay(to);
  if (start === null || end === null) throw new Error("Invalid test range");

  return orders.filter((order) => {
    const day = dayOf(order.orderedAt);
    if (day < start || day > end) return false;
    if (filters.channel && order.channel !== filters.channel) return false;
    if (filters.category && order.category !== filters.category) return false;
    if (filters.city === UNKNOWN_CITY) {
      if (order.city !== null) return false;
    } else if (filters.city && order.city !== filters.city) {
      return false;
    }
    return true;
  });
}

export function ordersForResolvedRange(
  orders: Order[],
  range: DateRange,
  period: "current" | "previous",
  filters: OrderFilters = {},
): Order[] {
  return period === "current"
    ? ordersForRange(orders, range.from, range.to, filters)
    : ordersForRange(orders, range.previousFrom, range.previousTo, filters);
}
