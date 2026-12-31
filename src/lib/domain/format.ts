import { DATASET_MIN_DATE, MONTHS_SHORT } from "./constants";
import { MS_PER_DAY, type DateRange } from "./dates";

const integerFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0,
});

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

export function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return normalizeZero(Math.round((value + Number.EPSILON) * factor) / factor);
}

export function formatFixed(value: number, digits: number): string {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(normalizeZero(value));
}

export function formatInteger(value: number): string {
  return integerFormatter.format(Math.round(value));
}

export function formatRupees(value: number): string {
  return `₹${formatInteger(value)}`;
}

function compactAmount(value: number, unit: number, digits: number): string {
  const scaled = value / unit;
  const rounded = roundTo(scaled, digits);
  const fractionDigits = Number.isInteger(rounded) ? 0 : digits;
  return formatFixed(scaled, fractionDigits);
}

/** Compact INR label for headline numbers, for example ₹1.61 Cr or ₹15.7 L. */
export function formatCompactRupees(value: number): string {
  const absolute = Math.abs(value);

  if (absolute >= 1e7) {
    return `₹${compactAmount(value, 1e7, 2)} Cr`;
  }

  if (absolute >= 1e5) {
    return `₹${compactAmount(value, 1e5, 1)} L`;
  }

  return formatRupees(value);
}

/** Axis labels keep the currency symbol so the unit is never ambiguous. */
export function formatAxisRupees(value: number): string {
  const absolute = Math.abs(value);

  if (absolute === 0) return "₹0";

  if (absolute >= 1e7) {
    return `₹${compactAmount(value, 1e7, 2)} Cr`;
  }

  if (absolute >= 1e5) {
    return `₹${compactAmount(value, 1e5, 1)} L`;
  }

  if (absolute >= 1e3) {
    return `₹${compactAmount(value, 1e3, 1)} k`;
  }

  return formatRupees(value);
}

export function formatPercent(rate: number | null, digits = 1): string {
  if (rate === null) return "-";
  return `${formatFixed(rate * 100, digits)}%`;
}

export function formatDays(days: number | null, digits = 1): string {
  if (days === null) return "-";
  return `${formatFixed(days, digits)} ${Math.abs(days) === 1 ? "day" : "days"}`;
}

/** Share of a total as a one-decimal percentage, for example "5.1%". */
export function formatShare(part: number, total: number, digits = 1): string {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) {
    return `${formatFixed(0, digits)}%`;
  }
  return `${formatFixed((part / total) * 100, digits)}%`;
}

function dayLabel(day: number): string {
  const date = new Date(day);
  return `${date.getUTCDate()} ${MONTHS_SHORT[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** Label for an inclusive range, for example "1 Jan - 31 Dec 2026". */
export function formatDateRangeLabel(fromDay: number, toDay: number): string {
  const from = new Date(fromDay);
  const to = new Date(toDay);
  const fromYear = from.getUTCFullYear();
  const toYear = to.getUTCFullYear();
  const fromCore = `${from.getUTCDate()} ${MONTHS_SHORT[from.getUTCMonth()]}`;
  const toCore = `${to.getUTCDate()} ${MONTHS_SHORT[to.getUTCMonth()]}`;

  if (fromDay === toDay) return dayLabel(fromDay);
  if (fromYear === toYear) return `${fromCore} - ${toCore} ${toYear}`;
  return `${fromCore} ${fromYear} - ${toCore} ${toYear}`;
}

export interface ComparisonDescription {
  /** Selected range, for example "1 Jan - 31 Dec 2026". */
  currentLabel: string;
  /** Equal-length window immediately before the selection. */
  previousLabel: string;
  days: number;
  /** False when the whole comparison window falls before the imported data. */
  previousInDataset: boolean;
}

/** Human labels for both sides of the period comparison. */
export function describeComparison(range: DateRange): ComparisonDescription {
  return {
    currentLabel: formatDateRangeLabel(range.fromDay, range.toDay),
    previousLabel: formatDateRangeLabel(range.previousFromDay, range.previousToDay),
    days: range.days,
    previousInDataset: range.previousTo >= DATASET_MIN_DATE,
  };
}

/** Stored timestamps are wall-clock India values held in UTC components. */
export function formatOrderDateTime(date: Date): string {
  const day = new Date(date);
  const hours = String(day.getUTCHours()).padStart(2, "0");
  const minutes = String(day.getUTCMinutes()).padStart(2, "0");

  return `${day.getUTCDate()} ${MONTHS_SHORT[day.getUTCMonth()]} ${day.getUTCFullYear()}, ${hours}:${minutes}`;
}

export function formatCalendarDate(date: Date): string {
  return `${date.getUTCDate()} ${MONTHS_SHORT[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function formatDurationParts(previousDay: number, currentDay: number): string {
  const days = Math.round((currentDay - previousDay) / MS_PER_DAY);
  return `${days} ${Math.abs(days) === 1 ? "day" : "days"}`;
}
