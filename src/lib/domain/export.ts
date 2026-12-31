import { dayOf, formatIsoDay } from "./dates";
import type { Order } from "./types";

export const CSV_COLUMNS = [
  "order_id",
  "ordered_at",
  "channel",
  "category",
  "city",
  "units",
  "amount_inr",
  "status",
  "delivered_on",
] as const;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function wallClockDateTime(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(
    date.getUTCDate(),
  )} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

function escapeCsv(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Export the source columns only, with a UTF-8 BOM and CRLF line endings. */
export function serializeOrdersCsv(orders: Order[]): string {
  const lines = [CSV_COLUMNS.join(",")];

  for (const order of orders) {
    const row = [
      order.orderId,
      wallClockDateTime(order.orderedAt),
      order.channel,
      order.category,
      order.city ?? "",
      String(order.units),
      String(order.amountInr),
      order.status,
      order.deliveredOn ? formatIsoDay(dayOf(order.deliveredOn)) : "",
    ];
    lines.push(row.map(escapeCsv).join(","));
  }

  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function exportFileName(from: string, to: string): string {
  return `harbor-goods-orders-${from}-to-${to}.csv`;
}
