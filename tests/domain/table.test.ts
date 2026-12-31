import { describe, expect, it } from "vitest";
import { exportFileName, serializeOrdersCsv } from "@/lib/domain/export";
import { resolveDateRange } from "@/lib/domain/dates";
import {
  filterTableOrders,
  getPageItems,
  getPagination,
  queryTableOrders,
  sortTableOrders,
} from "@/lib/domain/table";
import {
  allOrders,
  ordersForRange,
  ordersForResolvedRange,
} from "../helpers/orders";

const RANGE = resolveDateRange("2026-01-01", "2026-12-31");
const CURRENT = ordersForResolvedRange(allOrders(), RANGE, "current");
const OVERVIEW = queryTableOrders(
  CURRENT,
  { q: "", status: "all" },
  "ordered",
  "desc",
);
const WEBSITE_BENGALURU = ordersForRange(
  CURRENT,
  "2026-01-01",
  "2026-12-31",
  { channel: "Website", city: "Bengaluru" },
);
const FILTERED = queryTableOrders(
  WEBSITE_BENGALURU,
  { q: "", status: "all" },
  "ordered",
  "desc",
);

describe("orders table", () => {
  it("opens on the newest orders with eight rows per page", () => {
    expect(OVERVIEW).toHaveLength(4202);
    expect(OVERVIEW.slice(0, 8).map((order) => order.orderId)).toEqual([
      "HG-17206",
      "HG-17205",
      "HG-17204",
      "HG-17203",
      "HG-17202",
      "HG-17201",
      "HG-17200",
      "HG-17199",
    ]);

    const pagination = getPagination(OVERVIEW.length, 1);
    expect(pagination).toMatchObject({
      page: 1,
      totalPages: 526,
      startIndex: 0,
      endIndex: 8,
    });
  });

  it("matches the filtered screenshot rows", () => {
    expect(FILTERED).toHaveLength(380);
    expect(FILTERED.slice(0, 8).map((order) => order.orderId)).toEqual([
      "HG-17204",
      "HG-17191",
      "HG-17173",
      "HG-17136",
      "HG-17115",
      "HG-17113",
      "HG-17109",
      "HG-17025",
    ]);
    expect(getPagination(FILTERED.length, 1)).toMatchObject({
      totalPages: 48,
      endIndex: 8,
    });
  });

  it("searches order IDs case-insensitively", () => {
    const match = queryTableOrders(
      CURRENT,
      { q: "  hg-17204 ", status: "all" },
      "ordered",
      "desc",
    );
    expect(match.map((order) => order.orderId)).toEqual(["HG-17204"]);

    expect(filterTableOrders(CURRENT, { q: "17204", status: "all" })).toHaveLength(
      1,
    );
    expect(filterTableOrders(CURRENT, { q: "no-such-id", status: "all" })).toHaveLength(
      0,
    );
  });

  it("combines status with the global selection and search", () => {
    const cancelled = filterTableOrders(CURRENT, { q: "", status: "Cancelled" });
    expect(cancelled).toHaveLength(268);
    expect(cancelled.every((order) => order.status === "Cancelled")).toBe(true);

    const shippedInFiltered = filterTableOrders(WEBSITE_BENGALURU, {
      q: "",
      status: "Shipped",
    });
    expect(shippedInFiltered.map((order) => order.orderId)).toEqual(["HG-17204"]);
  });

  it("sorts by amount and keeps missing delivery dates last", () => {
    const cheapestFirst = sortTableOrders(CURRENT, "amount", "asc");
    expect(cheapestFirst[0].amountInr).toBeLessThanOrEqual(
      cheapestFirst[1].amountInr,
    );
    expect(cheapestFirst[0].amountInr).toBe(
      Math.min(...CURRENT.map((order) => order.amountInr)),
    );

    for (const direction of ["asc", "desc"] as const) {
      const byDelivery = sortTableOrders(CURRENT, "delivered", direction);
      const firstMissing = byDelivery.findIndex((order) => order.deliveredOn === null);
      expect(firstMissing).toBeGreaterThan(-1);
      expect(
        byDelivery.slice(firstMissing).every((order) => order.deliveredOn === null),
      ).toBe(true);
      expect(
        byDelivery.slice(0, firstMissing).every((order) => order.deliveredOn !== null),
      ).toBe(true);
    }
  });
});

describe("pagination", () => {
  it("clamps out-of-range page numbers", () => {
    expect(getPagination(380, 999)).toMatchObject({
      page: 48,
      startIndex: 376,
      endIndex: 380,
    });
    expect(getPagination(380, 0)).toMatchObject({ page: 1, startIndex: 0 });
    expect(getPagination(0, 9)).toMatchObject({
      page: 1,
      totalPages: 1,
      startIndex: 0,
      endIndex: 0,
    });
  });

  it("builds compact page links", () => {
    expect(getPageItems(1, 526)).toEqual([1, 2, 3, "gap", 526]);
    expect(getPageItems(10, 526)).toEqual([1, "gap", 9, 10, 11, "gap", 526]);
    expect(getPageItems(526, 526)).toEqual([1, "gap", 524, 525, 526]);
    expect(getPageItems(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("CSV export", () => {
  it("serializes the source columns in the original format", () => {
    const csv = serializeOrdersCsv(OVERVIEW.slice(0, 2));
    const lines = csv.split("\r\n");

    expect(csv.startsWith("\uFEFForder_id,ordered_at")).toBe(true);
    expect(lines[0]).toBe(
      "\uFEFForder_id,ordered_at,channel,category,city,units,amount_inr,status,delivered_on",
    );
    expect(lines[1]).toBe(
      "HG-17206,2026-12-31 21:48,Marketplace,Lighting,Mumbai,1,950,Shipped,",
    );
    expect(lines[2]).toContain(
      "HG-17205,2026-12-31 21:09,Store,Lighting,Bengaluru,2,2780,Shipped,",
    );
  });

  it("exports every matching row, including blank cities", () => {
    const csv = serializeOrdersCsv(FILTERED);
    const dataLines = csv.trimEnd().split("\r\n");

    expect(dataLines).toHaveLength(381);
    expect(dataLines.filter((line) => line.startsWith("HG-"))).toHaveLength(380);
    expect(exportFileName("2026-01-01", "2026-12-31")).toBe(
      "harbor-goods-orders-2026-01-01-to-2026-12-31.csv",
    );

    const noCityRow = serializeOrdersCsv(
      filterTableOrders(CURRENT, { q: "", status: "all" }).filter(
        (order) => order.city === null,
      ),
    ).split("\r\n")[1];
    expect(noCityRow.split(",")[4]).toBe("");
  });

  it("returns a valid header-only file when a filter matches nothing", () => {
    const csv = serializeOrdersCsv([]);
    expect(csv).toBe(
      "\uFEFForder_id,ordered_at,channel,category,city,units,amount_inr,status,delivered_on\r\n",
    );
    expect(csv.trimEnd().split("\r\n")).toHaveLength(1);
    expect(
      queryTableOrders(
        CURRENT,
        { q: "no-such-id", status: "all" },
        "amount",
        "asc",
      ),
    ).toHaveLength(0);
  });

  it("quotes fields containing commas and double quotes", () => {
    const [sample] = allOrders();
    const csv = serializeOrdersCsv([
      {
        ...sample,
        orderId: "HG-1",
        city: 'Delhi, "East"',
        deliveredOn: new Date(Date.UTC(2026, 0, 3)),
      },
    ]);

    expect(csv).toContain('"Delhi, ""East"""');
    expect(csv).toContain("\r\nHG-1,2025-01-01 08:34");
  });
});
