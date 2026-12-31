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
  /** Sum of calendar days from ordered_at to delivered_on across orders with a delivery date. */
  deliveryDays: number;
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
    deliveryDays: deliveryTotal,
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

function relativePercent(
  current: number | null,
  previous: number | null,
): number | null {
  if (current === null || previous === null || previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function percentDelta(
  current: number | null,
  previous: number | null,
): MetricDelta | null {
  const change = relativePercent(current, previous);
  if (change === null) return null;
  return signedDelta(roundTo(change, 1), "%");
}

function roundedPointDelta(current: number, previous: number): number {
  return roundTo(roundTo(current * 100, 1) - roundTo(previous * 100, 1), 1);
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
  return signedDelta(roundedPointDelta(current, previous), " pts");
}

function roundedDeliveryDelta(current: number, previous: number): number {
  return roundTo(roundTo(current, 1) - roundTo(previous, 1), 1);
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
  return signedDelta(roundedDeliveryDelta(current, previous), " days");
}

export type KpiKey =
  | "revenue"
  | "orders"
  | "averageOrderValue"
  | "returnRate"
  | "averageDeliveryDays";

export interface KpiDetailRow {
  label: string;
  value: string;
}

export interface KpiDetailBlock {
  /** Period label shown above the block, for example "1 Jan - 31 Dec 2026". */
  label: string;
  rows: KpiDetailRow[];
  /** The final calculation line, including the value shown on the card. */
  result: string;
}

export interface KpiDeltaDetail {
  title: string;
  rows: string[];
}

export interface KpiCardDetails {
  current: KpiDetailBlock;
  previous: KpiDetailBlock;
  delta: KpiDeltaDetail;
}

export interface KpiCardModel {
  key: KpiKey;
  label: string;
  value: string;
  delta: MetricDelta | null;
  note: string;
  hint: string;
  /** Accessible name for the info button that reveals the calculation. */
  infoLabel: string;
  details: KpiCardDetails;
}

const NOTE_NO_PRIOR = "No prior-period data";

function capitalize(label: string): string {
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function signedDecimal(value: number, digits: number): string {
  const rounded = roundTo(value, digits);
  const sign = rounded > 0 ? "+" : rounded < 0 ? "-" : "";
  return `${sign}${formatFixed(Math.abs(rounded), digits)}`;
}

function decimalRupees(value: number, digits = 4): string {
  return `₹${formatFixed(value, digits)}`;
}

function formatDeliveryGap(rawDiffDays: number): string {
  if (rawDiffDays === 0) return " (no difference)";
  const direction = rawDiffDays < 0 ? "faster" : "slower";
  const absMinutes = Math.abs(rawDiffDays) * 24 * 60;
  const roundedMinutes = Math.round(absMinutes);

  if (roundedMinutes === 0) return ` (less than a minute ${direction})`;
  if (roundedMinutes < 60) {
    return ` (about ${formatInteger(roundedMinutes)} minute${
      roundedMinutes === 1 ? "" : "s"
    } ${direction})`;
  }
  return ` (about ${formatFixed(absMinutes / 60, 1)} hours ${direction})`;
}

function allStatusCount(metrics: PeriodMetrics): number {
  return (
    metrics.delivered + metrics.shipped + metrics.returned + metrics.cancelled
  );
}

function noOrdersBlock(label: string): KpiDetailBlock {
  return { label, rows: [], result: "No orders in this period." };
}

function revenueBlock(label: string, metrics: PeriodMetrics): KpiDetailBlock {
  if (allStatusCount(metrics) === 0) return noOrdersBlock(label);

  return {
    label,
    rows: [
      {
        label: "Delivered + Shipped orders",
        value: formatInteger(metrics.orders),
      },
      {
        label: "Revenue (sum of amount_inr)",
        value: formatRupees(metrics.revenue),
      },
    ],
    result: `Shown as ${formatCompactRupees(metrics.revenue)}`,
  };
}

function ordersBlock(label: string, metrics: PeriodMetrics): KpiDetailBlock {
  if (allStatusCount(metrics) === 0) return noOrdersBlock(label);

  return {
    label,
    rows: [
      { label: "Delivered", value: formatInteger(metrics.delivered) },
      { label: "Shipped", value: formatInteger(metrics.shipped) },
    ],
    result: `Delivered + Shipped = ${formatInteger(metrics.orders)} ${
      metrics.orders === 1 ? "order" : "orders"
    }`,
  };
}

function averageOrderValueBlock(
  label: string,
  metrics: PeriodMetrics,
): KpiDetailBlock {
  if (allStatusCount(metrics) === 0) return noOrdersBlock(label);

  return {
    label,
    rows: [
      { label: "Revenue", value: formatRupees(metrics.revenue) },
      {
        label: "Delivered + Shipped orders",
        value: formatInteger(metrics.orders),
      },
    ],
    result:
      metrics.averageOrderValue === null
        ? "Not defined: no Delivered or Shipped orders."
        : `${formatRupees(metrics.revenue)} / ${formatInteger(
            metrics.orders,
          )} = ${decimalRupees(metrics.averageOrderValue)} (shown as ${formatRupees(
            metrics.averageOrderValue,
          )})`,
  };
}

function returnRateBlock(
  label: string,
  metrics: PeriodMetrics,
): KpiDetailBlock {
  if (allStatusCount(metrics) === 0) return noOrdersBlock(label);

  const denominator = metrics.delivered + metrics.returned;
  return {
    label,
    rows: [
      { label: "Returned", value: formatInteger(metrics.returned) },
      {
        label: "Delivered + Returned",
        value: formatInteger(denominator),
      },
    ],
    result:
      metrics.returnRate === null
        ? "Not defined: no Delivered or Returned orders."
        : `${formatInteger(metrics.returned)} / ${formatInteger(
            denominator,
          )} = ${formatFixed(
            metrics.returnRate * 100,
            4,
          )}% (shown as ${formatPercent(metrics.returnRate)})`,
  };
}

function deliveryBlock(label: string, metrics: PeriodMetrics): KpiDetailBlock {
  if (allStatusCount(metrics) === 0) return noOrdersBlock(label);

  return {
    label,
    rows: [
      {
        label: "Total delivery days",
        value: `${formatInteger(metrics.deliveryDays)} days`,
      },
      {
        label: "Orders with a delivery date",
        value: formatInteger(metrics.deliverySamples),
      },
    ],
    result:
      metrics.averageDeliveryDays === null
        ? "Not defined: no orders with a delivery date."
        : `${formatInteger(metrics.deliveryDays)} / ${formatInteger(
            metrics.deliverySamples,
          )} = ${formatDays(
            metrics.averageDeliveryDays,
            4,
          )} (shown as ${formatDays(metrics.averageDeliveryDays)})`,
  };
}

function relativeDeltaDetail(
  currentValue: number | null,
  previousValue: number | null,
  currentText: string,
  previousText: string,
  delta: MetricDelta | null,
  nullCurrentReason: string,
  nullPreviousReason: string,
): KpiDeltaDetail {
  if (delta === null) {
    let reason =
      "The previous value is zero, so a relative change is not defined.";
    if (currentValue === null) reason = nullCurrentReason;
    else if (previousValue === null) reason = nullPreviousReason;
    return { title: "No change shown", rows: [reason] };
  }

  const raw = relativePercent(currentValue, previousValue) ?? 0;
  return {
    title: `Change shown: ${delta.text}`,
    rows: [
      `(${currentText} - ${previousText}) / ${previousText} = ${signedDecimal(
        raw,
        3,
      )}%`,
      `Rounded to one decimal place: ${delta.text}`,
    ],
  };
}

function returnRateDeltaDetail(
  currentRate: number | null,
  previousRate: number | null,
  delta: MetricDelta | null,
): KpiDeltaDetail {
  if (delta === null || currentRate === null || previousRate === null) {
    const reason =
      currentRate === null
        ? "No Delivered or Returned orders in this period."
        : "No Delivered or Returned orders in the previous period.";
    return { title: "No change shown", rows: [reason] };
  }

  const currentPercent = currentRate * 100;
  const previousPercent = previousRate * 100;
  const rawDifference = currentPercent - previousPercent;
  const roundedDifference = roundedPointDelta(currentRate, previousRate);

  return {
    title: `Change shown: ${delta.text}`,
    rows: [
      `Rounded headline values: ${formatPercent(
        currentRate,
      )} - ${formatPercent(previousRate)} = ${signedDecimal(
        roundedDifference,
        1,
      )} pts`,
      `Unrounded: ${formatFixed(currentPercent, 4)}% vs ${formatFixed(
        previousPercent,
        4,
      )}%, a difference of ${signedDecimal(rawDifference, 4)} pts`,
      "The shown change subtracts the one-decimal percentages on the cards.",
    ],
  };
}

function deliveryDeltaDetail(
  currentAverage: number | null,
  previousAverage: number | null,
  delta: MetricDelta | null,
): KpiDeltaDetail {
  if (delta === null || currentAverage === null || previousAverage === null) {
    const reason =
      currentAverage === null
        ? "No delivery dates in this period."
        : "No delivery dates in the previous period.";
    return { title: "No change shown", rows: [reason] };
  }

  const roundedCurrent = roundTo(currentAverage, 1);
  const roundedPrevious = roundTo(previousAverage, 1);
  const roundedDifference = roundedDeliveryDelta(
    currentAverage,
    previousAverage,
  );
  const rawDifference = currentAverage - previousAverage;
  const rows = [
    `Rounded headline values: ${formatFixed(
      roundedCurrent,
      1,
    )} days - ${formatFixed(roundedPrevious, 1)} days = ${signedDecimal(
      roundedDifference,
      1,
    )} days`,
    `Unrounded: ${formatDays(currentAverage, 4)} vs ${formatDays(
      previousAverage,
      4,
    )}, a difference of ${signedDecimal(
      rawDifference,
      4,
    )} days${formatDeliveryGap(rawDifference)}`,
    "The shown change subtracts the one-decimal averages on the cards.",
  ];

  if (delta.direction === "flat" && rawDifference !== 0) {
    rows.push(
      "So 0.0 days means no change at one decimal place, not an identical average.",
    );
  }

  return { title: `Change shown: ${delta.text}`, rows };
}

export function buildKpiCards(
  current: PeriodMetrics,
  previous: PeriodMetrics,
  previousLabel = "previous period",
  currentLabel = "this period",
): KpiCardModel[] {
  const NOTE_PREVIOUS = `vs ${previousLabel}`;
  const currentBlockLabel = capitalize(currentLabel);
  const previousBlockLabel = capitalize(previousLabel);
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
      infoLabel: "How revenue is calculated",
      details: {
        current: revenueBlock(currentBlockLabel, current),
        previous: revenueBlock(previousBlockLabel, previous),
        delta: relativeDeltaDetail(
          current.revenue,
          previous.revenue,
          formatRupees(current.revenue),
          formatRupees(previous.revenue),
          revenueDelta,
          "No revenue in this period.",
          "No revenue in the previous period.",
        ),
      },
    },
    {
      key: "orders",
      label: "Orders",
      value: formatInteger(current.orders),
      delta: ordersDelta,
      note: ordersDelta ? NOTE_PREVIOUS : NOTE_NO_PRIOR,
      hint: "Count of Delivered and Shipped orders.",
      infoLabel: "How orders are counted",
      details: {
        current: ordersBlock(currentBlockLabel, current),
        previous: ordersBlock(previousBlockLabel, previous),
        delta: relativeDeltaDetail(
          current.orders,
          previous.orders,
          formatInteger(current.orders),
          formatInteger(previous.orders),
          ordersDelta,
          "No orders in this period.",
          "No orders in the previous period.",
        ),
      },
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
      infoLabel: "How average order value is calculated",
      details: {
        current: averageOrderValueBlock(currentBlockLabel, current),
        previous: averageOrderValueBlock(previousBlockLabel, previous),
        delta: relativeDeltaDetail(
          current.averageOrderValue,
          previous.averageOrderValue,
          current.averageOrderValue === null
            ? "-"
            : decimalRupees(current.averageOrderValue),
          previous.averageOrderValue === null
            ? "-"
            : decimalRupees(previous.averageOrderValue),
          aovDelta,
          "No Delivered or Shipped orders in this period.",
          "No Delivered or Shipped orders in the previous period.",
        ),
      },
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
      infoLabel: "How return rate is calculated",
      details: {
        current: returnRateBlock(currentBlockLabel, current),
        previous: returnRateBlock(previousBlockLabel, previous),
        delta: returnRateDeltaDetail(
          current.returnRate,
          previous.returnRate,
          returnDelta,
        ),
      },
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
      hint: "Average calendar days from ordered_at to delivered_on, using orders that have a delivery date.",
      infoLabel: "How average delivery time is calculated",
      details: {
        current: deliveryBlock(currentBlockLabel, current),
        previous: deliveryBlock(previousBlockLabel, previous),
        delta: deliveryDeltaDetail(
          current.averageDeliveryDays,
          previous.averageDeliveryDays,
          deliveryDelta,
        ),
      },
    },
  ];
}
