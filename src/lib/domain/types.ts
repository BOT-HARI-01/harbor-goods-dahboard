export const ORDER_STATUSES = [
  "Delivered",
  "Shipped",
  "Returned",
  "Cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Order {
  orderId: string;
  orderedAt: Date;
  channel: string;
  category: string;
  city: string | null;
  units: number;
  amountInr: number;
  status: OrderStatus;
  deliveredOn: Date | null;
}

export const SORT_KEYS = [
  "ordered",
  "order",
  "channel",
  "category",
  "city",
  "units",
  "amount",
  "status",
  "delivered",
] as const;

export type SortKey = (typeof SORT_KEYS)[number];
export type SortDirection = "asc" | "desc";

export interface DashboardQuery {
  from: string;
  to: string;
  channel: string | null;
  category: string | null;
  city: string | null;
  /** Selected heatmap weekday, Monday = 0 to Sunday = 6. */
  weekday: number | null;
  /** Selected heatmap hour of day, 0 to 23. */
  hour: number | null;
  q: string;
  status: OrderStatus | "all";
  sort: SortKey;
  dir: SortDirection;
  page: number;
}

export interface FilterOptions {
  channels: string[];
  categories: string[];
  cities: string[];
}
