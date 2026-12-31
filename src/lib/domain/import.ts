import { parse } from "csv-parse/sync";
import {
  dayOf,
  formatIsoDay,
  parseDay,
  parseNaiveDateTime,
} from "./dates";
import {
  ORDER_STATUSES,
  type Order,
  type OrderStatus,
} from "./types";
import { CSV_COLUMNS } from "./export";

export interface ImportSummary {
  totalRows: number;
  uniqueOrders: number;
  duplicateRows: number;
  blankCityOrders: number;
  dateFrom: string;
  dateTo: string;
}

export interface ParsedOrders {
  orders: Order[];
  summary: ImportSummary;
}

function rowError(row: number, message: string): Error {
  return new Error(`orders.csv row ${row}: ${message}`);
}

function parseInteger(
  raw: string,
  field: string,
  row: number,
  minimum: number,
): number {
  const value = raw.trim();
  if (!/^\d+$/.test(value)) {
    throw rowError(row, `${field} must be a whole number, received "${raw}".`);
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < minimum) {
    throw rowError(row, `${field} must be at least ${minimum}.`);
  }

  return parsed;
}

/**
 * Read the supplied CSV, validate every field, and drop exact duplicate order IDs.
 * A repeated order ID with different values is treated as an error instead of guessing.
 */
export function parseOrdersCsv(csv: string): ParsedOrders {
  const headerRows = parse(csv, {
    bom: true,
    to_line: 1,
    skip_empty_lines: false,
  }) as string[][];
  const header = headerRows[0] ?? [];

  const missing = CSV_COLUMNS.filter((column) => !header.includes(column));
  if (missing.length > 0) {
    throw new Error(`orders.csv is missing columns: ${missing.join(", ")}.`);
  }

  const records = parse(csv, {
    bom: true,
    columns: true,
    skip_empty_lines: true,
    relax_column_count: false,
    trim: false,
  }) as Record<string, string>[];

  const ordersById = new Map<string, Order>();
  let duplicateRows = 0;
  let minDay: number | null = null;
  let maxDay: number | null = null;

  records.forEach((record, index) => {
    const row = index + 2;
    const orderId = (record.order_id ?? "").trim();
    if (!/^HG-\d+$/.test(orderId)) {
      throw rowError(row, `invalid order_id "${record.order_id}".`);
    }

    const orderedText = (record.ordered_at ?? "").trim();
    const orderedMs = parseNaiveDateTime(orderedText);
    if (orderedMs === null) {
      throw rowError(row, `invalid ordered_at "${record.ordered_at}".`);
    }
    const orderedAt = new Date(orderedMs);

    const deliveredText = (record.delivered_on ?? "").trim();
    const deliveredDay =
      deliveredText === "" ? null : parseDay(deliveredText);
    if (deliveredText !== "" && deliveredDay === null) {
      throw rowError(row, `invalid delivered_on "${record.delivered_on}".`);
    }
    if (deliveredDay !== null && deliveredDay < dayOf(orderedAt)) {
      throw rowError(row, "delivered_on cannot be earlier than ordered_at.");
    }

    const channel = (record.channel ?? "").trim();
    const category = (record.category ?? "").trim();
    if (!channel) throw rowError(row, "channel is required.");
    if (!category) throw rowError(row, "category is required.");

    const statusText = (record.status ?? "").trim();
    if (!(ORDER_STATUSES as readonly string[]).includes(statusText)) {
      throw rowError(row, `unknown status "${record.status}".`);
    }
    const status = statusText as OrderStatus;

    const city = (record.city ?? "").trim() || null;
    const units = parseInteger(record.units ?? "", "units", row, 1);
    const amountInr = parseInteger(record.amount_inr ?? "", "amount_inr", row, 0);

    const order: Order = {
      orderId,
      orderedAt,
      channel,
      category,
      city,
      units,
      amountInr,
      status,
      deliveredOn: deliveredDay === null ? null : new Date(deliveredDay),
    };

    const existing = ordersById.get(orderId);
    if (existing) {
      if (JSON.stringify(existing) !== JSON.stringify(order)) {
        throw rowError(
          row,
          `${orderId} appears more than once with different values.`,
        );
      }
      duplicateRows += 1;
      return;
    }

    ordersById.set(orderId, order);
    const orderedDay = dayOf(orderedAt);
    minDay = minDay === null ? orderedDay : Math.min(minDay, orderedDay);
    maxDay = maxDay === null ? orderedDay : Math.max(maxDay, orderedDay);
  });

  const orders = Array.from(ordersById.values());

  return {
    orders,
    summary: {
      totalRows: records.length,
      uniqueOrders: orders.length,
      duplicateRows,
      blankCityOrders: orders.filter((order) => order.city === null).length,
      dateFrom: formatIsoDay(minDay ?? 0),
      dateTo: formatIsoDay(maxDay ?? 0),
    },
  };
}
