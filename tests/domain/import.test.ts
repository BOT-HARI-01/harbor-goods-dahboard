import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseOrdersCsv } from "@/lib/domain/import";

const HEADER =
  "order_id,ordered_at,channel,category,city,units,amount_inr,status,delivered_on";

function csv(...rows: string[]): string {
  return [HEADER, ...rows].join("\n");
}

const VALID_ROW =
  "HG-90001,2026-01-05 10:15,Website,Decor,Bengaluru,2,1500,Delivered,2026-01-07";

describe("parseOrdersCsv", () => {
  it("imports the supplied dataset and removes exact duplicate rows", () => {
    const source = readFileSync(
      join(process.cwd(), "data", "orders.csv"),
      "utf8",
    );
    const { orders, summary } = parseOrdersCsv(source);

    expect(summary).toEqual({
      totalRows: 7246,
      uniqueOrders: 7206,
      duplicateRows: 40,
      blankCityOrders: 25,
      dateFrom: "2025-01-01",
      dateTo: "2026-12-31",
    });
    expect(orders).toHaveLength(7206);
    expect(new Set(orders.map((order) => order.orderId)).size).toBe(7206);
  });

  it("converts valid rows and keeps a missing city as null", () => {
    const { orders, summary } = parseOrdersCsv(
      csv(
        VALID_ROW,
        "HG-90002,2026-02-10 23:45,Store,Lighting,,1,800,Shipped,",
      ),
    );

    expect(orders).toHaveLength(2);
    expect(orders[0]).toEqual({
      orderId: "HG-90001",
      orderedAt: new Date(Date.UTC(2026, 0, 5, 10, 15)),
      channel: "Website",
      category: "Decor",
      city: "Bengaluru",
      units: 2,
      amountInr: 1500,
      status: "Delivered",
      deliveredOn: new Date(Date.UTC(2026, 0, 7)),
    });
    expect(orders[1].city).toBeNull();
    expect(orders[1].deliveredOn).toBeNull();
    expect(summary.blankCityOrders).toBe(1);
  });

  it("collapses an identical duplicate order ID", () => {
    const { orders, summary } = parseOrdersCsv(csv(VALID_ROW, VALID_ROW));

    expect(orders).toHaveLength(1);
    expect(summary.totalRows).toBe(2);
    expect(summary.duplicateRows).toBe(1);
  });

  it("rejects the same order ID with different values", () => {
    const changed = VALID_ROW.replace("1500", "1600");
    expect(() => parseOrdersCsv(csv(VALID_ROW, changed))).toThrow(
      /appears more than once with different values/,
    );
  });

  it("rejects an invalid ordered_at value", () => {
    const bad = VALID_ROW.replace("2026-01-05 10:15", "2026-02-30 10:15");
    expect(() => parseOrdersCsv(csv(bad))).toThrow(/invalid ordered_at/);
  });

  it("rejects a delivery date before the order date", () => {
    const bad = VALID_ROW.replace("2026-01-07", "2026-01-04");
    expect(() => parseOrdersCsv(csv(bad))).toThrow(
      /delivered_on cannot be earlier/,
    );
  });

  it("rejects an unknown status", () => {
    const bad = VALID_ROW.replace("Delivered", "Lost");
    expect(() => parseOrdersCsv(csv(bad))).toThrow(/unknown status/);
  });

  it("rejects a non-integer units value", () => {
    const bad = VALID_ROW.replace(",2,1500,", ",2.5,1500,");
    expect(() => parseOrdersCsv(csv(bad))).toThrow(/units must be a whole number/);
  });

  it("rejects a file with missing columns", () => {
    expect(() => parseOrdersCsv("order_id,ordered_at\nHG-1,2026-01-01 10:00")).toThrow(
      /missing columns/,
    );
  });
});
