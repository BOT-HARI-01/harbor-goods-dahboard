import {
  CHANNEL_ORDER,
  MONTHS_SHORT,
  WEEKDAYS,
} from "./constants";
import {
  MS_PER_DAY,
  type DateRange,
  dayOf,
  monthKeyOf,
  monthKeyOfDay,
} from "./dates";
import { roundTo } from "./format";
import { isRevenueOrder } from "./metrics";
import { orderHour, orderWeekday } from "./time";
import type { Order } from "./types";

export interface MonthBucket {
  key: string;
  label: string;
  startDay: number;
}

/** One bucket for every calendar month touched by the selected range. */
export function buildMonthBuckets(fromDay: number, toDay: number): MonthBucket[] {
  const from = new Date(fromDay);
  const to = new Date(toDay);
  const spansYears = from.getUTCFullYear() !== to.getUTCFullYear();
  const lastYear = to.getUTCFullYear();
  const lastMonth = to.getUTCMonth();

  let year = from.getUTCFullYear();
  let month = from.getUTCMonth();
  const buckets: MonthBucket[] = [];

  while (year < lastYear || (year === lastYear && month <= lastMonth)) {
    const monthText = String(month + 1).padStart(2, "0");
    const label = spansYears
      ? `${MONTHS_SHORT[month]} '${String(year).slice(-2)}`
      : MONTHS_SHORT[month];

    buckets.push({
      key: `${year}-${monthText}`,
      label,
      startDay: Date.UTC(year, month, 1),
    });

    month += 1;
    if (month === 12) {
      month = 0;
      year += 1;
    }
  }

  return buckets;
}

export interface RevenueMonthPoint {
  key: string;
  label: string;
  current: number;
  previous: number;
}

export interface RevenueByMonthData {
  points: RevenueMonthPoint[];
  currentOrderCount: number;
  previousOrderCount: number;
}

/**
 * Revenue by month for the selected period and the previous period.
 * Previous-period days are mapped by day offset so the two lines share an axis
 * even when the selected dates do not start on the first of a month.
 */
export function buildRevenueByMonth(
  currentOrders: Order[],
  previousOrders: Order[],
  range: DateRange,
): RevenueByMonthData {
  const buckets = buildMonthBuckets(range.fromDay, range.toDay);
  const points: RevenueMonthPoint[] = buckets.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    current: 0,
    previous: 0,
  }));
  const byKey = new Map(points.map((point) => [point.key, point]));

  let currentOrderCount = 0;
  for (const order of currentOrders) {
    if (!isRevenueOrder(order)) continue;
    const point = byKey.get(monthKeyOf(order.orderedAt));
    if (!point) continue;
    point.current += order.amountInr;
    currentOrderCount += 1;
  }

  let previousOrderCount = 0;
  for (const order of previousOrders) {
    if (!isRevenueOrder(order)) continue;
    const dayOffset = Math.round(
      (dayOf(order.orderedAt) - range.previousFromDay) / MS_PER_DAY,
    );
    if (dayOffset < 0 || dayOffset >= range.days) continue;

    const mappedDay = range.fromDay + dayOffset * MS_PER_DAY;
    const point = byKey.get(monthKeyOfDay(mappedDay));
    if (!point) continue;

    point.previous += order.amountInr;
    previousOrderCount += 1;
  }

  return { points, currentOrderCount, previousOrderCount };
}

export interface CategoryRevenuePoint {
  category: string;
  revenue: number;
}

export function buildCategoryRevenue(orders: Order[]): CategoryRevenuePoint[] {
  const totals = new Map<string, number>();

  for (const order of orders) {
    if (!isRevenueOrder(order)) continue;
    totals.set(order.category, (totals.get(order.category) ?? 0) + order.amountInr);
  }

  return Array.from(totals, ([category, revenue]) => ({ category, revenue })).sort(
    (a, b) => b.revenue - a.revenue || a.category.localeCompare(b.category),
  );
}

export interface ChannelMonthRow {
  key: string;
  label: string;
  total: number;
  counts: Record<string, number>;
}

export interface OrdersByChannelData {
  rows: ChannelMonthRow[];
  channels: string[];
  maxTotal: number;
  orderCount: number;
}

export function buildOrdersByChannel(
  orders: Order[],
  range: DateRange,
): OrdersByChannelData {
  const buckets = buildMonthBuckets(range.fromDay, range.toDay);
  const rows: ChannelMonthRow[] = buckets.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    total: 0,
    counts: {},
  }));
  const byKey = new Map(rows.map((row) => [row.key, row]));
  const presentChannels = new Set<string>();
  let orderCount = 0;

  for (const order of orders) {
    if (!isRevenueOrder(order)) continue;
    const row = byKey.get(monthKeyOf(order.orderedAt));
    if (!row) continue;

    row.total += 1;
    row.counts[order.channel] = (row.counts[order.channel] ?? 0) + 1;
    presentChannels.add(order.channel);
    orderCount += 1;
  }

  const knownChannels = CHANNEL_ORDER.filter((channel) =>
    presentChannels.has(channel),
  );
  const extraChannels = Array.from(presentChannels)
    .filter((channel) => !(CHANNEL_ORDER as readonly string[]).includes(channel))
    .sort((a, b) => a.localeCompare(b));

  return {
    rows,
    channels: [...knownChannels, ...extraChannels],
    maxTotal: rows.reduce((highest, row) => Math.max(highest, row.total), 0),
    orderCount,
  };
}

export interface HeatmapDay {
  label: string;
  counts: number[];
}

export interface HeatmapData {
  days: HeatmapDay[];
  max: number;
  total: number;
}

/** Orders are counted by weekday (Monday first) and hour of ordered_at. */
export function buildHeatmap(orders: Order[]): HeatmapData {
  const days: HeatmapDay[] = WEEKDAYS.map((label) => ({
    label,
    counts: Array.from({ length: 24 }, () => 0),
  }));
  let total = 0;

  for (const order of orders) {
    if (!isRevenueOrder(order)) continue;
    days[orderWeekday(order.orderedAt)].counts[orderHour(order.orderedAt)] += 1;
    total += 1;
  }

  const max = days.reduce(
    (highest, day) => Math.max(highest, ...day.counts),
    0,
  );

  return { days, max, total };
}

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export function heatLevel(count: number, max: number): HeatLevel {
  if (count <= 0 || max <= 0) return 0;
  const ratio = count / max;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

export interface AxisScale {
  max: number;
  ticks: number[];
}

const NICE_STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/** Build a zero-based axis with readable steps for either INR or order counts. */
export function niceAxis(
  maxValue: number,
  options: { intervals?: number; integerOnly?: boolean } = {},
): AxisScale {
  const intervals = options.intervals ?? 4;
  const safeMax = Number.isFinite(maxValue) && maxValue > 0 ? maxValue : 1;
  const rawStep = safeMax / intervals;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const fraction = rawStep / magnitude;
  const niceFraction =
    NICE_STEPS.find((candidate) => candidate >= fraction - 1e-9) ?? 10;

  let step = niceFraction * magnitude;
  if (options.integerOnly) step = Math.max(1, Math.ceil(step - 1e-9));

  const ticks = Array.from({ length: intervals + 1 }, (_, index) =>
    roundTo(index * step, 6),
  );

  return { max: ticks[ticks.length - 1], ticks };
}
