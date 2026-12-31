import { WEEKDAYS } from "./constants";
import type { Order } from "./types";

export interface TimeSlot {
  /** Monday is 0, Sunday is 6. */
  weekday: number;
  /** 0 to 23, in the supplied India wall-clock time. */
  hour: number;
}

/** Weekday index in the heatmap's Monday-first order. */
export function orderWeekday(date: Date): number {
  return (date.getUTCDay() + 6) % 7;
}

export function orderHour(date: Date): number {
  return date.getUTCHours();
}

/** Accept only a complete weekday and hour pair, each within range. */
export function toTimeSlot(
  weekday: number | null | undefined,
  hour: number | null | undefined,
): TimeSlot | null {
  if (weekday === null || weekday === undefined) return null;
  if (hour === null || hour === undefined) return null;
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return null;
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return null;
  return { weekday, hour };
}

export function timeSlotFromQuery(query: {
  weekday: number | null;
  hour: number | null;
}): TimeSlot | null {
  return toTimeSlot(query.weekday, query.hour);
}

/** Keep only orders placed in the selected weekday-hour slot. */
export function filterOrdersByTimeSlot(
  orders: Order[],
  slot: TimeSlot | null,
): Order[] {
  if (!slot) return orders;

  return orders.filter(
    (order) =>
      orderWeekday(order.orderedAt) === slot.weekday &&
      orderHour(order.orderedAt) === slot.hour,
  );
}

export interface OrderScope {
  channel: string | null;
  category: string | null;
  timeSlot: TimeSlot | null;
}

/**
 * Apply the in-memory parts of the dashboard selection. City is applied in the
 * database query, so the same helper serves full views and per-chart views
 * that intentionally leave out one dimension.
 */
export function selectOrdersForScope(
  orders: Order[],
  scope: OrderScope,
): Order[] {
  return filterOrdersByTimeSlot(
    orders.filter(
      (order) =>
        (!scope.channel || order.channel === scope.channel) &&
        (!scope.category || order.category === scope.category),
    ),
    scope.timeSlot,
  );
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Label such as "Sat 20:00-20:59". */
export function formatTimeSlotLabel(slot: TimeSlot): string {
  const weekday = WEEKDAYS[slot.weekday] ?? "";
  return `${weekday} ${pad(slot.hour)}:00-${pad(slot.hour)}:59`;
}
