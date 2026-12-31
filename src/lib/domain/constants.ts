export const PAGE_SIZE = 8;

export const DEFAULT_FROM = "2026-01-01";
export const DEFAULT_TO = "2026-12-31";
export const DATASET_MIN_DATE = "2025-01-01";
export const DATASET_MAX_DATE = "2026-12-31";

export const PRESETS = [
  { id: "2026", label: "2026", from: "2026-01-01", to: "2026-12-31" },
  { id: "2025", label: "2025", from: "2025-01-01", to: "2025-12-31" },
  {
    id: "all",
    label: "All dates",
    from: DATASET_MIN_DATE,
    to: DATASET_MAX_DATE,
  },
] as const;

export type PresetId = (typeof PRESETS)[number]["id"];

export const UNKNOWN_CITY = "Unknown";

export const CHANNEL_ORDER = [
  "Website",
  "Mobile app",
  "Marketplace",
  "Store",
] as const;

export const CHANNEL_COLORS: Record<string, string> = {
  Website: "#1f5fd6",
  "Mobile app": "#df642b",
  Marketplace: "#0e9a7e",
  Store: "#e2a41b",
};

export const FALLBACK_CHANNEL_COLORS = ["#7c5cd6", "#b5487a", "#54706b"];

export const ORDER_STATUS_LABELS: Record<string, string> = {
  Delivered: "Delivered",
  Shipped: "Shipped",
  Returned: "Returned",
  Cancelled: "Cancelled",
};

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export const MONTHS_SHORT = [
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
] as const;
