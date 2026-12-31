import { describe, expect, it } from "vitest";
import {
  buildCategoryRevenue,
  buildHeatmap,
  buildMonthBuckets,
  buildOrdersByChannel,
  buildRevenueByMonth,
  heatLevel,
  niceAxis,
} from "@/lib/domain/charts";
import { parseDay, resolveDateRange } from "@/lib/domain/dates";
import { computeMetrics } from "@/lib/domain/metrics";
import {
  allOrders,
  ordersForRange,
  ordersForResolvedRange,
} from "../helpers/orders";

const RANGE = resolveDateRange("2026-01-01", "2026-12-31");

describe("month buckets", () => {
  it("returns one labelled bucket per calendar month", () => {
    const buckets = buildMonthBuckets(
      parseDay("2026-01-01")!,
      parseDay("2026-12-31")!,
    );
    expect(buckets.map((bucket) => bucket.label)).toEqual([
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ]);
  });

  it("adds a short year when the selection crosses a year", () => {
    const buckets = buildMonthBuckets(
      parseDay("2025-12-15")!,
      parseDay("2026-01-10")!,
    );
    expect(buckets.map((bucket) => bucket.label)).toEqual([
      "Dec '25",
      "Jan '26",
    ]);
  });
});

describe("buildRevenueByMonth", () => {
  it("matches the monthly revenue in the overview screenshot", () => {
    const orders = allOrders();
    const data = buildRevenueByMonth(
      ordersForResolvedRange(orders, RANGE, "current"),
      ordersForResolvedRange(orders, RANGE, "previous"),
      RANGE,
    );

    expect(data.points.map((point) => point.current)).toEqual([
      1004850, 950890, 1230480, 1084210, 1072230, 1146190, 1248340, 1401380,
      1076180, 1921910, 2537620, 1388120,
    ]);
    expect(data.points.map((point) => point.previous)).toEqual([
      593520, 445050, 742370, 741260, 738960, 778790, 759330, 1098790, 853120,
      1998140, 1985740, 1002050,
    ]);
    expect(data.currentOrderCount).toBe(3573);
    expect(data.previousOrderCount).toBe(2585);
  });

  it("maps the previous period by day offset for a partial range", () => {
    const range = resolveDateRange("2026-03-15", "2026-05-20");
    const orders = allOrders();
    const current = ordersForResolvedRange(orders, range, "current");
    const previous = ordersForResolvedRange(orders, range, "previous");
    const data = buildRevenueByMonth(current, previous, range);

    expect(data.points.map((point) => point.label)).toEqual([
      "Mar",
      "Apr",
      "May",
    ]);
    expect(data.points.reduce((sum, point) => sum + point.current, 0)).toBe(
      computeMetrics(current).revenue,
    );
    expect(data.points.reduce((sum, point) => sum + point.previous, 0)).toBe(
      computeMetrics(previous).revenue,
    );
  });

  it("returns zero-filled months for an empty selection", () => {
    const data = buildRevenueByMonth([], [], RANGE);
    expect(data.points).toHaveLength(12);
    expect(data.points.every((point) => point.current === 0)).toBe(true);
    expect(data.currentOrderCount).toBe(0);
  });
});

describe("buildCategoryRevenue", () => {
  it("sorts category revenue from highest to lowest", () => {
    const current = ordersForResolvedRange(allOrders(), RANGE, "current");
    expect(buildCategoryRevenue(current)).toEqual([
      { category: "Furniture", revenue: 6583660 },
      { category: "Cookware", revenue: 2754840 },
      { category: "Lighting", revenue: 2517050 },
      { category: "Textiles", revenue: 1720070 },
      { category: "Decor", revenue: 1463080 },
      { category: "Storage", revenue: 1023700 },
    ]);
  });

  it("uses only Delivered and Shipped orders", () => {
    const [sample] = allOrders();
    const rows = buildCategoryRevenue([
      { ...sample, category: "Decor", amountInr: 1000, status: "Delivered" },
      { ...sample, orderId: "A", category: "Decor", amountInr: 500, status: "Shipped" },
      { ...sample, orderId: "B", category: "Decor", amountInr: 9999, status: "Cancelled" },
      { ...sample, orderId: "C", category: "Decor", amountInr: 9999, status: "Returned" },
    ]);
    expect(rows).toEqual([{ category: "Decor", revenue: 1500 }]);
  });
});

describe("buildOrdersByChannel", () => {
  it("counts monthly orders per channel", () => {
    const current = ordersForResolvedRange(allOrders(), RANGE, "current");
    const data = buildOrdersByChannel(current, RANGE);

    expect(data.channels).toEqual([
      "Website",
      "Mobile app",
      "Marketplace",
      "Store",
    ]);
    expect(data.orderCount).toBe(3573);
    expect(data.maxTotal).toBe(507);
    expect(data.rows[0]).toMatchObject({
      label: "Jan",
      total: 220,
      counts: { Website: 89, "Mobile app": 67, Marketplace: 37, Store: 27 },
    });
    expect(data.rows[10]).toMatchObject({
      label: "Nov",
      total: 507,
      counts: { Website: 154, "Mobile app": 203, Marketplace: 94, Store: 56 },
    });
  });

  it("shows only the selected channel after a channel filter", () => {
    const filtered = ordersForRange(allOrders(), "2026-01-01", "2026-12-31", {
      channel: "Website",
      city: "Bengaluru",
    });
    const data = buildOrdersByChannel(filtered, RANGE);

    expect(data.channels).toEqual(["Website"]);
    expect(data.orderCount).toBe(326);
    expect(data.rows.reduce((sum, row) => sum + row.total, 0)).toBe(326);
  });

  it("handles an empty selection", () => {
    const data = buildOrdersByChannel([], RANGE);
    expect(data.channels).toEqual([]);
    expect(data.rows).toHaveLength(12);
    expect(data.maxTotal).toBe(0);
    expect(data.orderCount).toBe(0);
  });
});

describe("buildHeatmap", () => {
  it("matches the weekday and hour distribution for 2026", () => {
    const current = ordersForResolvedRange(allOrders(), RANGE, "current");
    const data = buildHeatmap(current);

    expect(data.days.map((day) => day.label)).toEqual([
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Sun",
    ]);
    expect(data.days.every((day) => day.counts.length === 24)).toBe(true);
    expect(data.total).toBe(3573);
    expect(data.max).toBe(75);
    expect(data.days[5].counts[20]).toBe(75);
    expect(
      data.days.reduce(
        (sum, day) => sum + day.counts.reduce((daySum, count) => daySum + count, 0),
        0,
      ),
    ).toBe(3573);
  });

  it("maps counts to five intensity levels", () => {
    expect(heatLevel(0, 80)).toBe(0);
    expect(heatLevel(10, 80)).toBe(1);
    expect(heatLevel(30, 80)).toBe(2);
    expect(heatLevel(55, 80)).toBe(3);
    expect(heatLevel(80, 80)).toBe(4);
    expect(heatLevel(1, 0)).toBe(0);
  });
});

describe("niceAxis", () => {
  it("picks readable steps for money and counts", () => {
    expect(niceAxis(2_540_000).ticks).toEqual([
      0, 800_000, 1_600_000, 2_400_000, 3_200_000,
    ]);
    expect(niceAxis(54, { integerOnly: true }).ticks).toEqual([
      0, 15, 30, 45, 60,
    ]);
    expect(niceAxis(10, { integerOnly: true }).ticks).toEqual([
      0, 3, 6, 9, 12,
    ]);
  });
});
