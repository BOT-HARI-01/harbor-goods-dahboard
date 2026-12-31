import { describe, expect, it } from "vitest";
import { resolveDateRange } from "@/lib/domain/dates";
import {
  buildKpiCards,
  computeMetrics,
  countOrdersByStatus,
  deliveryDaysDelta,
  percentDelta,
  percentagePointDelta,
} from "@/lib/domain/metrics";
import {
  allOrders,
  ordersForRange,
  ordersForResolvedRange,
} from "../helpers/orders";

const RANGE = resolveDateRange("2026-01-01", "2026-12-31");

function metricsForCurrentYear() {
  const orders = allOrders();
  return {
    current: computeMetrics(ordersForResolvedRange(orders, RANGE, "current")),
    previous: computeMetrics(ordersForResolvedRange(orders, RANGE, "previous")),
  };
}

function metricsForWebsiteBengaluru() {
  const orders = allOrders();
  return {
    current: computeMetrics(
      ordersForRange(orders, "2026-01-01", "2026-12-31", {
        channel: "Website",
        city: "Bengaluru",
      }),
    ),
    previous: computeMetrics(
      ordersForRange(orders, "2025-01-01", "2025-12-31", {
        channel: "Website",
        city: "Bengaluru",
      }),
    ),
  };
}

describe("computeMetrics", () => {
  it("matches the 2026 overview screenshot", () => {
    const { current, previous } = metricsForCurrentYear();

    expect(current).toMatchObject({
      revenue: 16_062_400,
      orders: 3573,
      delivered: 3543,
      shipped: 30,
      returned: 361,
      cancelled: 268,
      deliverySamples: 3904,
      deliveryDays: 13_155,
    });
    expect(current.averageOrderValue).toBeCloseTo(4495.49398, 4);
    expect(current.returnRate).toBeCloseTo(361 / 3904, 10);
    expect(current.averageDeliveryDays).toBeCloseTo(3.36962, 4);

    expect(previous).toMatchObject({
      revenue: 11_737_120,
      orders: 2585,
      delivered: 2585,
      shipped: 0,
      returned: 246,
      cancelled: 173,
      deliverySamples: 2831,
      deliveryDays: 9_654,
    });
    expect(previous.returnRate).toBeCloseTo(246 / 2831, 10);
    expect(previous.averageDeliveryDays).toBeCloseTo(3.4101, 4);
  });

  it("matches the Website + Bengaluru screenshot", () => {
    const { current, previous } = metricsForWebsiteBengaluru();

    expect(current).toMatchObject({
      revenue: 1_574_430,
      orders: 326,
      delivered: 325,
      shipped: 1,
      returned: 32,
      cancelled: 22,
      deliverySamples: 357,
    });
    expect(current.averageOrderValue).toBeCloseTo(4829.53988, 4);
    expect(current.returnRate).toBeCloseTo(32 / 357, 10);
    expect(current.averageDeliveryDays).toBeCloseTo(3.2437, 4);

    expect(previous).toMatchObject({
      revenue: 1_166_990,
      orders: 247,
      delivered: 247,
      returned: 31,
      cancelled: 13,
      deliverySamples: 278,
    });
    expect(previous.averageOrderValue).toBeCloseTo(4724.65587, 4);
    expect(previous.returnRate).toBeCloseTo(31 / 278, 10);
    expect(previous.averageDeliveryDays).toBeCloseTo(3.58993, 4);
  });

  it("returns null averages when there are no orders", () => {
    const metrics = computeMetrics([]);
    expect(metrics).toEqual({
      revenue: 0,
      orders: 0,
      averageOrderValue: null,
      returnRate: null,
      averageDeliveryDays: null,
      delivered: 0,
      shipped: 0,
      returned: 0,
      cancelled: 0,
      deliverySamples: 0,
      deliveryDays: 0,
    });
  });

  it("keeps Shipped out of the return-rate denominator", () => {
    const [sample] = allOrders();
    const metrics = computeMetrics([
      { ...sample, status: "Delivered", deliveredOn: new Date(sample.orderedAt) },
      { ...sample, orderId: "A", status: "Shipped", deliveredOn: null },
      { ...sample, orderId: "B", status: "Returned" },
      { ...sample, orderId: "C", status: "Cancelled", deliveredOn: null },
    ]);

    expect(metrics.orders).toBe(2);
    expect(metrics.returnRate).toBe(0.5);
    expect(metrics.deliverySamples).toBe(2);
  });
});

describe("status counts", () => {
  it("counts every all-status row for the quick status pills", () => {
    const current = ordersForResolvedRange(allOrders(), RANGE, "current");

    expect(countOrdersByStatus(current)).toEqual({
      all: 4202,
      Delivered: 3543,
      Shipped: 30,
      Returned: 361,
      Cancelled: 268,
    });
    expect(countOrdersByStatus([])).toEqual({
      all: 0,
      Delivered: 0,
      Shipped: 0,
      Returned: 0,
      Cancelled: 0,
    });
  });

  it("keeps Delivered + Shipped separate from the all-status table total", () => {
    const current = ordersForResolvedRange(allOrders(), RANGE, "current");
    const metrics = computeMetrics(current);
    const counts = countOrdersByStatus(current);

    expect(metrics.orders).toBe(counts.Delivered + counts.Shipped);
    expect(metrics.orders).toBe(3573);
    expect(counts.all).toBe(4202);
  });
});

describe("KPI cards", () => {
  it("formats the 2026 overview card values and changes", () => {
    const { current, previous } = metricsForCurrentYear();
    const cards = buildKpiCards(current, previous);

    expect(cards.map((card) => [card.value, card.delta?.text])).toEqual([
      ["₹1.61 Cr", "+36.9%"],
      ["3,573", "+38.2%"],
      ["₹4,495", "-1.0%"],
      ["9.2%", "+0.5 pts"],
      ["3.4 days", "0.0 days"],
    ]);
    expect(cards[4].delta?.direction).toBe("flat");
    expect(cards.every((card) => card.note === "vs previous period")).toBe(true);
  });

  it("names the exact previous date window when one is supplied", () => {
    const { current, previous } = metricsForCurrentYear();
    const cards = buildKpiCards(current, previous, "1 Jan - 31 Dec 2025");

    expect(cards.map((card) => card.value)).toEqual([
      "₹1.61 Cr",
      "3,573",
      "₹4,495",
      "9.2%",
      "3.4 days",
    ]);
    expect(
      cards.every((card) => card.note === "vs 1 Jan - 31 Dec 2025"),
    ).toBe(true);
  });

  it("shows the exact inputs and formulas behind each KPI in the info details", () => {
    const { current, previous } = metricsForCurrentYear();
    const cards = buildKpiCards(
      current,
      previous,
      "1 Jan - 31 Dec 2025",
      "1 Jan - 31 Dec 2026",
    );
    const byKey = Object.fromEntries(cards.map((card) => [card.key, card]));

    expect(cards.every((card) => card.infoLabel.startsWith("How "))).toBe(true);

    const revenue = byKey.revenue.details;
    expect(revenue.current.label).toBe("1 Jan - 31 Dec 2026");
    expect(revenue.previous.label).toBe("1 Jan - 31 Dec 2025");
    expect(revenue.current.rows).toEqual([
      { label: "Delivered + Shipped orders", value: "3,573" },
      { label: "Revenue (sum of amount_inr)", value: "₹1,60,62,400" },
    ]);
    expect(revenue.current.result).toBe("Shown as ₹1.61 Cr");
    expect(revenue.previous.result).toBe("Shown as ₹1.17 Cr");
    expect(revenue.delta).toEqual({
      title: "Change shown: +36.9%",
      rows: [
        "(₹1,60,62,400 - ₹1,17,37,120) / ₹1,17,37,120 = +36.851%",
        "Rounded to one decimal place: +36.9%",
      ],
    });

    expect(byKey.orders.details.current.rows).toEqual([
      { label: "Delivered", value: "3,543" },
      { label: "Shipped", value: "30" },
    ]);
    expect(byKey.orders.details.current.result).toBe(
      "Delivered + Shipped = 3,573 orders",
    );

    expect(byKey.averageOrderValue.details.current.result).toBe(
      "₹1,60,62,400 / 3,573 = ₹4,495.4940 (shown as ₹4,495)",
    );
    expect(byKey.averageOrderValue.details.previous.result).toBe(
      "₹1,17,37,120 / 2,585 = ₹4,540.4720 (shown as ₹4,540)",
    );
    expect(byKey.averageOrderValue.details.delta.rows[0]).toBe(
      "(₹4,495.4940 - ₹4,540.4720) / ₹4,540.4720 = -0.991%",
    );

    expect(byKey.returnRate.details.current.rows).toEqual([
      { label: "Returned", value: "361" },
      { label: "Delivered + Returned", value: "3,904" },
    ]);
    expect(byKey.returnRate.details.current.result).toBe(
      "361 / 3,904 = 9.2469% (shown as 9.2%)",
    );
    expect(byKey.returnRate.details.delta).toEqual({
      title: "Change shown: +0.5 pts",
      rows: [
        "Rounded headline values: 9.2% - 8.7% = +0.5 pts",
        "Unrounded: 9.2469% vs 8.6895%, a difference of +0.5574 pts",
        "The shown change subtracts the one-decimal percentages on the cards.",
      ],
    });
  });

  it("explains a flat delivery change with the unrounded averages and minutes", () => {
    const { current, previous } = metricsForCurrentYear();
    const cards = buildKpiCards(
      current,
      previous,
      "1 Jan - 31 Dec 2025",
      "1 Jan - 31 Dec 2026",
    );
    const delivery = cards.find((card) => card.key === "averageDeliveryDays")!;

    expect(delivery.delta).toEqual({ direction: "flat", text: "0.0 days" });
    expect(delivery.details.current.rows).toEqual([
      { label: "Total delivery days", value: "13,155 days" },
      { label: "Orders with a delivery date", value: "3,904" },
    ]);
    expect(delivery.details.current.result).toBe(
      "13,155 / 3,904 = 3.3696 days (shown as 3.4 days)",
    );
    expect(delivery.details.previous.rows).toEqual([
      { label: "Total delivery days", value: "9,654 days" },
      { label: "Orders with a delivery date", value: "2,831" },
    ]);
    expect(delivery.details.previous.result).toBe(
      "9,654 / 2,831 = 3.4101 days (shown as 3.4 days)",
    );
    expect(delivery.details.delta).toEqual({
      title: "Change shown: 0.0 days",
      rows: [
        "Rounded headline values: 3.4 days - 3.4 days = 0.0 days",
        "Unrounded: 3.3696 days vs 3.4101 days, a difference of -0.0405 days (about 58 minutes faster)",
        "The shown change subtracts the one-decimal averages on the cards.",
        "So 0.0 days means no change at one decimal place, not an identical average.",
      ],
    });
  });

  it("describes missing previous-period inputs without inventing values", () => {
    const { current } = metricsForCurrentYear();
    const cards = buildKpiCards(
      current,
      computeMetrics([]),
      "1 Jan - 31 Dec 2024",
      "1 Jan 2025 - 31 Dec 2026",
    );
    const byKey = Object.fromEntries(cards.map((card) => [card.key, card]));

    for (const key of [
      "revenue",
      "orders",
      "averageOrderValue",
      "returnRate",
      "averageDeliveryDays",
    ] as const) {
      expect(byKey[key].details.previous.rows).toEqual([]);
      expect(byKey[key].details.previous.result).toBe(
        "No orders in this period.",
      );
      expect(byKey[key].details.previous.label).toBe("1 Jan - 31 Dec 2024");
      expect(byKey[key].details.delta.title).toBe("No change shown");
    }
    expect(byKey.revenue.details.delta.rows[0]).toBe(
      "The previous value is zero, so a relative change is not defined.",
    );
    expect(byKey.averageOrderValue.details.delta.rows[0]).toBe(
      "No Delivered or Shipped orders in the previous period.",
    );
    expect(byKey.returnRate.details.delta.rows[0]).toBe(
      "No Delivered or Returned orders in the previous period.",
    );
    expect(byKey.averageDeliveryDays.details.delta.rows[0]).toBe(
      "No delivery dates in the previous period.",
    );
  });

  it("handles a current period without delivered, returned or dated orders", () => {
    const { previous } = metricsForCurrentYear();
    const [sample] = allOrders();
    const cancelledOnly = computeMetrics([
      { ...sample, status: "Cancelled", deliveredOn: null },
    ]);
    const cards = buildKpiCards(
      cancelledOnly,
      previous,
      "1 Jan - 31 Dec 2025",
      "1 Jan - 31 Dec 2026",
    );
    const byKey = Object.fromEntries(cards.map((card) => [card.key, card]));

    expect(byKey.averageOrderValue.details.current.label).toBe(
      "1 Jan - 31 Dec 2026",
    );
    expect(byKey.averageOrderValue.details.current.result).toBe(
      "Not defined: no Delivered or Shipped orders.",
    );
    expect(byKey.returnRate.details.current.result).toBe(
      "Not defined: no Delivered or Returned orders.",
    );
    expect(byKey.averageDeliveryDays.details.current.result).toBe(
      "Not defined: no orders with a delivery date.",
    );
    expect(byKey.averageOrderValue.details.delta.rows[0]).toBe(
      "No Delivered or Shipped orders in this period.",
    );
    expect(byKey.returnRate.details.delta.rows[0]).toBe(
      "No Delivered or Returned orders in this period.",
    );
    expect(byKey.averageDeliveryDays.details.delta.rows[0]).toBe(
      "No delivery dates in this period.",
    );
    expect(byKey.revenue.details.delta.title).toBe("Change shown: -100.0%");
    expect(byKey.revenue.details.delta.rows[0]).toBe(
      "(₹0 - ₹1,17,37,120) / ₹1,17,37,120 = -100.000%",
    );
  });

  it("formats the Website + Bengaluru card values and changes", () => {
    const { current, previous } = metricsForWebsiteBengaluru();
    const cards = buildKpiCards(current, previous);

    expect(cards.map((card) => [card.value, card.delta?.text])).toEqual([
      ["₹15.7 L", "+34.9%"],
      ["326", "+32.0%"],
      ["₹4,830", "+2.2%"],
      ["9.0%", "-2.2 pts"],
      ["3.2 days", "-0.4 days"],
    ]);
    expect(cards[2].delta?.direction).toBe("up");
    expect(cards[4].delta?.direction).toBe("down");
  });

  it("explains missing comparisons instead of showing a fake change", () => {
    const { current } = metricsForCurrentYear();
    const withNoPrevious = buildKpiCards(current, computeMetrics([]));

    expect(withNoPrevious.every((card) => card.delta === null)).toBe(true);
    expect(withNoPrevious.every((card) => card.note === "No prior-period data")).toBe(
      true,
    );

    const noOrders = buildKpiCards(computeMetrics([]), current);
    expect(noOrders[2].value).toBe("-");
    expect(noOrders[2].note).toBe(
      "No delivered or shipped orders in this period",
    );
    expect(noOrders[3].note).toBe(
      "No delivered or returned orders in this period",
    );
    expect(noOrders[4].note).toBe("No delivery dates in this period");
  });
});

describe("delta helpers", () => {
  it("returns null when a percentage comparison is undefined", () => {
    expect(percentDelta(100, 0)).toBeNull();
    expect(percentDelta(null, 100)).toBeNull();
    expect(percentDelta(120, 100)).toEqual({ direction: "up", text: "+20.0%" });
  });

  it("reports return-rate change in percentage points", () => {
    expect(percentagePointDelta(0.092469, 0.086895)).toEqual({
      direction: "up",
      text: "+0.5 pts",
    });
    expect(percentagePointDelta(null, 0.1)).toBeNull();
  });

  it("subtracts rounded delivery averages so the card adds up", () => {
    expect(deliveryDaysDelta(3.2437, 3.58993)).toEqual({
      direction: "down",
      text: "-0.4 days",
    });
    expect(deliveryDaysDelta(3.36962, 3.4101)).toEqual({
      direction: "flat",
      text: "0.0 days",
    });
  });
});
