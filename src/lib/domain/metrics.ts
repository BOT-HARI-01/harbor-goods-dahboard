import { MS_PER_DAY, dayOf } from "./dates";
import {
  formatCompactRupees,
  formatDays,
  formatFixed,
  formatInteger,
  formatPercent,
  formatRupees,
  roundTo,
} from "./format";
import type { Order, OrderStatus } from "./types";

export function isRevenueOrder(order: Pick<Order, "status">): boolean {
  return order.status === "Delivered" || order.status === "Shipped";
}

export interface PeriodMetrics {
  revenue: number;
  orders: number;
  averageOrderValue: number | null;
  returnRate: number | null;
  averageDeliveryDays: number | null;
  delivered: number;
  shipped: number;
  returned: number;
  cancelled: number;
  deliverySamples: number;
}

export function computeMetrics(orders: Order[]): PeriodMetrics {
  let revenue = 0;
  let orderCount = 0;
  let delivered = 0;
  let shipped = 0;
  let returned = 0;
  let cancelled = 0;
  let deliveryTotal = 0;
  let deliverySamples = 0;

  for (const order of orders) {
    if (order.status === "Delivered") delivered += 1;
    if (order.status === "Shipped") shipped += 1;
    if (order.status === "Returned") returned += 1;
    if (order.status === "Cancelled") cancelled += 1;

    if (isRevenueOrder(order)) {
      revenue += order.amountInr;
      orderCount += 1;
    }

    if (order.deliveredOn) {
      deliveryTotal += (dayOf(order.deliveredOn) - dayOf(order.orderedAt)) / MS_PER_DAY;
      deliverySamples += 1;
    }
  }

  const returnDenominator = delivered + returned;

  return {
    revenue,
    orders: orderCount,
    averageOrderValue: orderCount > 0 ? revenue / orderCount : null,
    returnRate: returnDenominator > 0 ? returned / returnDenominator : null,
    averageDeliveryDays:
      deliverySamples > 0 ? deliveryTotal / deliverySamples : null,
    delivered,
    shipped,
    returned,
    cancelled,
    deliverySamples,
  };
}

export type StatusCounts = Record<OrderStatus | "all", number>;

/** Count every row in a selection by status, plus the all-status total. */
export function countOrdersByStatus(orders: Order[]): StatusCounts {
  const counts: StatusCounts = {
    all: orders.length,
    Delivered: 0,
    Shipped: 0,
    Returned: 0,
    Cancelled: 0,
  };

  for (const order of orders) counts[order.status] += 1;
  return counts;
}

export type DeltaDirection = "up" | "down" | "flat";

export interface MetricDelta {
  direction: DeltaDirection;
  text: string;
}

function signedDelta(rounded: number, suffix: string): MetricDelta {
  const direction: DeltaDirection =
    rounded > 0 ? "up" : rounded < 0 ? "down" : "flat";
  const prefix = rounded > 0 ? "+" : rounded < 0 ? "-" : "";

  return {
    direction,
    text: `${prefix}${formatFixed(Math.abs(rounded), 1)}${suffix}`,
  };
}

export function percentDelta(
  current: number | null,
  previous: number | null,
): MetricDelta | null {
  if (current === null || previous === null || previous === 0) return null;
  const change = ((current - previous) / Math.abs(previous)) * 100;
  return signedDelta(roundTo(change, 1), "%");
}

/**
 * Subtracting the one-decimal rates shown on the cards keeps the displayed
 * change consistent with the two percentages (for example 9.2% - 8.7% = +0.5).
 */
export function percentagePointDelta(
  current: number | null,
  previous: number | null,
): MetricDelta | null {
  if (current === null || previous === null) return null;
  const change = roundTo(
    roundTo(current * 100, 1) - roundTo(previous * 100, 1),
    1,
  );
  return signedDelta(change, " pts");
}

/**
 * The summary card shows averages to one decimal place. Subtracting the rounded
 * values keeps the displayed change consistent with the two headline numbers.
 */
export function deliveryDaysDelta(
  current: number | null,
  previous: number | null,
): MetricDelta | null {
  if (current === null || previous === null) return null;
  const change = roundTo(roundTo(current, 1) - roundTo(previous, 1), 1);
  return signedDelta(change, " days");
}

export type KpiKey =
  | "revenue"
  | "orders"
  | "averageOrderValue"
  | "returnRate"
  | "averageDeliveryDays";

export interface KpiCardModel {
  key: KpiKey;
  label: string;
  value: string;
  delta: MetricDelta | null;
  note: string;
  hint: string;
}

const NOTE_NO_PRIOR = "No prior-period data";

export function buildKpiCards(
  current: PeriodMetrics,
  previous: PeriodMetrics,
  previousLabel = "previous period",
): KpiCardModel[] {
  const NOTE_PREVIOUS = `vs ${previousLabel}`;
  const revenueDelta = percentDelta(current.revenue, previous.revenue);
  const ordersDelta = percentDelta(current.orders, previous.orders);
  const aovDelta = percentDelta(
    current.averageOrderValue,
    previous.averageOrderValue,
  );
  const returnDelta = percentagePointDelta(
    current.returnRate,
    previous.returnRate,
  );
  const deliveryDelta = deliveryDaysDelta(
    current.averageDeliveryDays,
    previous.averageDeliveryDays,
  );

  return [
    {
      key: "revenue",
      label: "Revenue",
      value: formatCompactRupees(current.revenue),
      delta: revenueDelta,
      note: revenueDelta ? NOTE_PREVIOUS : NOTE_NO_PRIOR,
      hint: "Total amount_inr for Delivered and Shipped orders.",
    },
    {
      key: "orders",
      label: "Orders",
      value: formatInteger(current.orders),
      delta: ordersDelta,
      note: ordersDelta ? NOTE_PREVIOUS : NOTE_NO_PRIOR,
      hint: "Count of Delivered and Shipped orders.",
    },
    {
      key: "averageOrderValue",
      label: "Average order value",
      value:
        current.averageOrderValue === null
          ? "-"
          : formatRupees(current.averageOrderValue),
      delta: aovDelta,
      note:
        current.averageOrderValue === null
          ? "No delivered or shipped orders in this period"
          : aovDelta
            ? NOTE_PREVIOUS
            : NOTE_NO_PRIOR,
      hint: "Revenue divided by Delivered and Shipped orders.",
    },
    {
      key: "returnRate",
      label: "Return rate",
      value: formatPercent(current.returnRate),
      delta: returnDelta,
      note:
        current.returnRate === null
          ? "No delivered or returned orders in this period"
          : returnDelta
            ? NOTE_PREVIOUS
            : NOTE_NO_PRIOR,
      hint: "Returned orders divided by Delivered plus Returned orders.",
    },
    {
      key: "averageDeliveryDays",
      label: "Average delivery time",
      value: formatDays(current.averageDeliveryDays),
      delta: deliveryDelta,
      note:
        current.averageDeliveryDays === null
          ? "No delivery dates in this period"
          : deliveryDelta
            ? NOTE_PREVIOUS
            : NOTE_NO_PRIOR,
      hint: "Average calendar days from ordered_at to delivered_on for orders with a delivery date.",
    },
  ];
}
