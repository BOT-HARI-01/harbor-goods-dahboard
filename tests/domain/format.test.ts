import { describe, expect, it } from "vitest";
import { parseDay, resolveDateRange } from "@/lib/domain/dates";
import {
  describeComparison,
  formatAxisRupees,
  formatCalendarDate,
  formatCompactRupees,
  formatDateRangeLabel,
  formatDays,
  formatFixed,
  formatInteger,
  formatOrderDateTime,
  formatPercent,
  formatRupees,
  formatShare,
  roundTo,
} from "@/lib/domain/format";

describe("number and currency formatting", () => {
  it("groups numbers the Indian way", () => {
    expect(formatInteger(3573)).toBe("3,573");
    expect(formatInteger(4202)).toBe("4,202");
    expect(formatInteger(16062400)).toBe("1,60,62,400");
    expect(formatRupees(4495.49)).toBe("₹4,495");
    expect(formatRupees(1400000)).toBe("₹14,00,000");
  });

  it("uses crore and lakh for compact headline values", () => {
    expect(formatCompactRupees(16062400)).toBe("₹1.61 Cr");
    expect(formatCompactRupees(1574430)).toBe("₹15.7 L");
    expect(formatCompactRupees(6583660)).toBe("₹65.8 L");
    expect(formatCompactRupees(0)).toBe("₹0");
    expect(formatCompactRupees(45000)).toBe("₹45,000");
  });

  it("keeps the currency symbol on chart axis labels", () => {
    expect(formatAxisRupees(0)).toBe("₹0");
    expect(formatAxisRupees(400000)).toBe("₹4 L");
    expect(formatAxisRupees(240000)).toBe("₹2.4 L");
    expect(formatAxisRupees(600000)).toBe("₹6 L");
    expect(formatAxisRupees(20000)).toBe("₹20 k");
  });

  it("formats rates, days and signed-looking zero values", () => {
    expect(formatPercent(0.092469, 1)).toBe("9.2%");
    expect(formatPercent(0.0896359, 1)).toBe("9.0%");
    expect(formatPercent(null)).toBe("-");
    expect(formatDays(3.36962)).toBe("3.4 days");
    expect(formatDays(null)).toBe("-");
    expect(formatFixed(-0, 1)).toBe("0.0");
    expect(roundTo(1.005, 2)).toBe(1.01);
  });

  it("formats shares of a total and stays safe at zero", () => {
    expect(formatShare(75, 3573)).toBe("2.1%");
    expect(formatShare(1, 3)).toBe("33.3%");
    expect(formatShare(0, 85)).toBe("0.0%");
    expect(formatShare(5, 0)).toBe("0.0%");
    expect(formatShare(75, 3573, 0)).toBe("2%");
  });
});

describe("date formatting without timezone shifts", () => {
  it("formats stored wall-clock timestamps", () => {
    expect(formatOrderDateTime(new Date(Date.UTC(2026, 11, 31, 21, 48)))).toBe(
      "31 Dec 2026, 21:48",
    );
    expect(formatCalendarDate(new Date(Date.UTC(2026, 11, 31)))).toBe(
      "31 Dec 2026",
    );
  });

  it("labels same-year, cross-year and single-day ranges", () => {
    expect(
      formatDateRangeLabel(parseDay("2026-01-01")!, parseDay("2026-12-31")!),
    ).toBe("1 Jan - 31 Dec 2026");
    expect(
      formatDateRangeLabel(parseDay("2025-12-01")!, parseDay("2026-01-31")!),
    ).toBe("1 Dec 2025 - 31 Jan 2026");
    expect(
      formatDateRangeLabel(parseDay("2026-12-31")!, parseDay("2026-12-31")!),
    ).toBe("31 Dec 2026");
  });

  it("describes both sides of the comparison window", () => {
    expect(describeComparison(resolveDateRange("2026-01-01", "2026-12-31"))).toEqual({
      currentLabel: "1 Jan - 31 Dec 2026",
      previousLabel: "1 Jan - 31 Dec 2025",
      days: 365,
      previousInDataset: true,
    });

    const partial = describeComparison(
      resolveDateRange("2026-03-01", "2026-03-31"),
    );
    expect(partial).toEqual({
      currentLabel: "1 Mar - 31 Mar 2026",
      previousLabel: "29 Jan - 28 Feb 2026",
      days: 31,
      previousInDataset: true,
    });

    const oneDay = describeComparison(resolveDateRange("2026-03-01", "2026-03-01"));
    expect(oneDay).toEqual({
      currentLabel: "1 Mar 2026",
      previousLabel: "28 Feb 2026",
      days: 1,
      previousInDataset: true,
    });

    const beforeDataset = describeComparison(
      resolveDateRange("2025-01-01", "2026-12-31"),
    );
    expect(beforeDataset).toEqual({
      currentLabel: "1 Jan 2025 - 31 Dec 2026",
      previousLabel: "2 Jan 2023 - 31 Dec 2024",
      days: 730,
      previousInDataset: false,
    });
  });
});
