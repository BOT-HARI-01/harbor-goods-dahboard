import { describe, expect, it } from "vitest";
import { resolveDateRange } from "@/lib/domain/dates";
import {
  filterOrdersByTimeSlot,
  formatTimeSlotLabel,
  orderHour,
  orderWeekday,
  selectOrdersForScope,
  timeSlotFromQuery,
  toTimeSlot,
} from "@/lib/domain/time";
import { allOrders, ordersForResolvedRange } from "../helpers/orders";

const RANGE = resolveDateRange("2026-01-01", "2026-12-31");
const CURRENT = ordersForResolvedRange(allOrders(), RANGE, "current");

describe("time helpers", () => {
  it("maps timestamps to a Monday-first weekday and UTC hour", () => {
    const sample = new Date(Date.UTC(2026, 11, 31, 21, 48));
    expect(orderWeekday(sample)).toBe(3);
    expect(orderHour(sample)).toBe(21);

    expect(orderWeekday(new Date(Date.UTC(2026, 0, 4, 9, 0)))).toBe(6);
    expect(orderWeekday(new Date(Date.UTC(2026, 0, 5, 9, 0)))).toBe(0);
  });

  it("accepts only a complete, in-range weekday and hour pair", () => {
    expect(toTimeSlot(0, 0)).toEqual({ weekday: 0, hour: 0 });
    expect(toTimeSlot(6, 23)).toEqual({ weekday: 6, hour: 23 });
    expect(toTimeSlot(5, 20)).toEqual({ weekday: 5, hour: 20 });

    expect(toTimeSlot(null, 20)).toBeNull();
    expect(toTimeSlot(5, null)).toBeNull();
    expect(toTimeSlot(7, 20)).toBeNull();
    expect(toTimeSlot(-1, 20)).toBeNull();
    expect(toTimeSlot(5, 24)).toBeNull();
    expect(toTimeSlot(5, -1)).toBeNull();
    expect(toTimeSlot(1.5, 20)).toBeNull();
    expect(toTimeSlot(5, 20.5)).toBeNull();
  });

  it("reads a slot from a query object only when both fields are present", () => {
    expect(timeSlotFromQuery({ weekday: 5, hour: 20 })).toEqual({
      weekday: 5,
      hour: 20,
    });
    expect(timeSlotFromQuery({ weekday: 5, hour: null })).toBeNull();
    expect(timeSlotFromQuery({ weekday: null, hour: 20 })).toBeNull();
  });

  it("labels slots with the weekday name and full hour range", () => {
    expect(formatTimeSlotLabel({ weekday: 5, hour: 20 })).toBe(
      "Sat 20:00-20:59",
    );
    expect(formatTimeSlotLabel({ weekday: 0, hour: 0 })).toBe(
      "Mon 00:00-00:59",
    );
  });

  it("filters the 2026 selection to Saturday 20:00 without changing the source", () => {
    const slot = { weekday: 5, hour: 20 };
    const filtered = filterOrdersByTimeSlot(CURRENT, slot);

    // The table keeps every status, so this is 85 rows. The heatmap and KPI
    // count only Delivered + Shipped, which is 75 for the same slot.
    expect(filtered).toHaveLength(85);
    expect(
      filtered.every(
        (order) => orderWeekday(order.orderedAt) === 5 && orderHour(order.orderedAt) === 20,
      ),
    ).toBe(true);

    expect(filterOrdersByTimeSlot(CURRENT, null)).toBe(CURRENT);
    expect(filterOrdersByTimeSlot(CURRENT, { weekday: 2, hour: 3 })).toHaveLength(1);
  });

  it("combines channel and category filters with the time slot", () => {
    const slot = { weekday: 5, hour: 20 };
    const scoped = selectOrdersForScope(CURRENT, {
      channel: "Website",
      category: null,
      timeSlot: slot,
    });
    const expected = CURRENT.filter(
      (order) =>
        order.channel === "Website" &&
        orderWeekday(order.orderedAt) === 5 &&
        orderHour(order.orderedAt) === 20,
    );

    expect(scoped.map((order) => order.orderId)).toEqual(
      expected.map((order) => order.orderId),
    );
    expect(scoped).toHaveLength(24);

    const categoryOnly = selectOrdersForScope(CURRENT, {
      channel: null,
      category: "Furniture",
      timeSlot: null,
    });
    expect(categoryOnly.length).toBeGreaterThan(0);
    expect(categoryOnly.every((order) => order.category === "Furniture")).toBe(
      true,
    );
  });
});
