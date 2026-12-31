import {
  DATASET_MAX_DATE,
  DATASET_MIN_DATE,
  DEFAULT_FROM,
  DEFAULT_TO,
  PRESETS,
  type PresetId,
  UNKNOWN_CITY,
} from "./constants";
import { formatIsoDay, parseDay } from "./dates";
import { formatDateRangeLabel } from "./format";
import {
  formatTimeSlotLabel,
  timeSlotFromQuery,
  toTimeSlot,
} from "./time";
import {
  ORDER_STATUSES,
  SORT_KEYS,
  type DashboardQuery,
  type FilterOptions,
  type OrderStatus,
  type SortDirection,
  type SortKey,
} from "./types";

export type RawSearchParams = Record<string, string | string[] | undefined>;

export const DEFAULT_QUERY: DashboardQuery = {
  from: DEFAULT_FROM,
  to: DEFAULT_TO,
  channel: null,
  category: null,
  city: null,
  weekday: null,
  hour: null,
  q: "",
  status: "all",
  sort: "ordered",
  dir: "desc",
  page: 1,
};

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function cleanText(
  value: string | string[] | undefined,
  maxLength: number,
): string {
  const raw = firstValue(value);
  if (typeof raw !== "string") return "";
  return raw.trim().slice(0, maxLength);
}

const MIN_DAY = parseDay(DATASET_MIN_DATE);
const MAX_DAY = parseDay(DATASET_MAX_DATE);

function isDateWithinDataset(value: string): boolean {
  const day = parseDay(value);
  return day !== null && MIN_DAY !== null && MAX_DAY !== null && day >= MIN_DAY && day <= MAX_DAY;
}

/** Read untrusted URL parameters into a complete, safe query object. */
export function parseDashboardQuery(raw: RawSearchParams): DashboardQuery {
  const fromCandidate = cleanText(raw.from, 10);
  const toCandidate = cleanText(raw.to, 10);
  const hasValidRange =
    isDateWithinDataset(fromCandidate) &&
    isDateWithinDataset(toCandidate) &&
    fromCandidate <= toCandidate;

  const from = hasValidRange ? fromCandidate : DEFAULT_FROM;
  const to = hasValidRange ? toCandidate : DEFAULT_TO;

  const channel = cleanText(raw.channel, 60) || null;
  const category = cleanText(raw.category, 60) || null;
  const city = cleanText(raw.city, 60) || null;
  const q = cleanText(raw.q, 80);

  const weekday = parseIntegerParam(raw.weekday);
  const hour = parseIntegerParam(raw.hour);
  const slot = toTimeSlot(weekday, hour);

  const statusCandidate = cleanText(raw.status, 20);
  const status: OrderStatus | "all" = (ORDER_STATUSES as readonly string[]).includes(
    statusCandidate,
  )
    ? (statusCandidate as OrderStatus)
    : "all";

  const sortCandidate = cleanText(raw.sort, 20);
  const sort: SortKey = (SORT_KEYS as readonly string[]).includes(sortCandidate)
    ? (sortCandidate as SortKey)
    : "ordered";

  const dir: SortDirection = cleanText(raw.dir, 10) === "asc" ? "asc" : "desc";

  const pageCandidate = cleanText(raw.page, 8);
  const parsedPage = /^\d+$/.test(pageCandidate) ? Number(pageCandidate) : 1;
  const page = Math.min(Math.max(parsedPage, 1), 100_000);

  return {
    from,
    to,
    channel,
    category,
    city,
    weekday: slot ? slot.weekday : null,
    hour: slot ? slot.hour : null,
    q,
    status,
    sort,
    dir,
    page,
  };
}

/** Read an integer text parameter, returning null for anything else. */
function parseIntegerParam(value: string | string[] | undefined): number | null {
  const candidate = cleanText(value, 4);
  if (!/^\d+$/.test(candidate)) return null;
  const parsed = Number(candidate);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/** Drop filter values that do not exist in the database. */
export function validateFilterOptions(
  query: DashboardQuery,
  options: FilterOptions,
): DashboardQuery {
  return {
    ...query,
    channel:
      query.channel && options.channels.includes(query.channel)
        ? query.channel
        : null,
    category:
      query.category && options.categories.includes(query.category)
        ? query.category
        : null,
    city: query.city && options.cities.includes(query.city) ? query.city : null,
  };
}

export function getActivePreset(query: DashboardQuery): PresetId | null {
  const preset = PRESETS.find(
    (item) => item.from === query.from && item.to === query.to,
  );
  return preset ? preset.id : null;
}

/** Convert a validated city to the database value. Unknown means a missing city. */
export function cityDatabaseValue(city: string | null): string | null | undefined {
  if (!city) return undefined;
  return city === UNKNOWN_CITY ? null : city;
}

export function hasActiveView(query: DashboardQuery): boolean {
  return (
    query.from !== DEFAULT_FROM ||
    query.to !== DEFAULT_TO ||
    query.channel !== null ||
    query.category !== null ||
    query.city !== null ||
    query.weekday !== null ||
    query.hour !== null ||
    query.q !== "" ||
    query.status !== "all" ||
    query.sort !== "ordered" ||
    query.dir !== "desc"
  );
}

function toSearchParams(
  query: DashboardQuery,
  includePage: boolean,
): URLSearchParams {
  const params = new URLSearchParams();

  if (query.from !== DEFAULT_FROM || query.to !== DEFAULT_TO) {
    params.set("from", query.from);
    params.set("to", query.to);
  }

  if (query.channel) params.set("channel", query.channel);
  if (query.category) params.set("category", query.category);
  if (query.city) params.set("city", query.city);

  const slot = timeSlotFromQuery(query);
  if (slot) {
    params.set("weekday", String(slot.weekday));
    params.set("hour", String(slot.hour));
  }

  if (query.q) params.set("q", query.q);
  if (query.status !== "all") params.set("status", query.status);

  if (query.sort !== "ordered" || query.dir !== "desc") {
    params.set("sort", query.sort);
    params.set("dir", query.dir);
  }

  if (includePage && query.page > 1) {
    params.set("page", String(query.page));
  }

  return params;
}

export interface HrefOptions {
  resetPage?: boolean;
}

/** Build a dashboard URL after applying a partial state change. */
export function buildDashboardHref(
  query: DashboardQuery,
  patch: Partial<DashboardQuery> = {},
  options: HrefOptions = {},
): string {
  const next: DashboardQuery = { ...query, ...patch };
  if (options.resetPage && patch.page === undefined) next.page = 1;

  const search = toSearchParams(next, true).toString();
  return search ? `/?${search}` : "/";
}

/** CSV export keeps the active filters, search, status and sort, but not the page. */
export function buildExportHref(query: DashboardQuery): string {
  const search = toSearchParams(query, false).toString();
  return search ? `/api/export?${search}` : "/api/export";
}

export interface ActiveFilterChip {
  key: "period" | "channel" | "category" | "city" | "time" | "status" | "search";
  label: string;
  /** Dashboard URL with only this filter removed. */
  href: string;
}

/** Summarise every active filter as a removable chip, in the order shown. */
export function buildActiveFilterChips(
  query: DashboardQuery,
): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];

  if (query.from !== DEFAULT_FROM || query.to !== DEFAULT_TO) {
    const fromDay = parseDay(query.from);
    const toDay = parseDay(query.to);
    chips.push({
      key: "period",
      label: `Period: ${
        fromDay !== null && toDay !== null
          ? formatDateRangeLabel(fromDay, toDay)
          : `${query.from} to ${query.to}`
      }`,
      href: buildDashboardHref(
        query,
        { from: DEFAULT_FROM, to: DEFAULT_TO },
        { resetPage: true },
      ),
    });
  }

  if (query.channel) {
    chips.push({
      key: "channel",
      label: `Channel: ${query.channel}`,
      href: buildDashboardHref(query, { channel: null }, { resetPage: true }),
    });
  }

  if (query.category) {
    chips.push({
      key: "category",
      label: `Category: ${query.category}`,
      href: buildDashboardHref(query, { category: null }, { resetPage: true }),
    });
  }

  if (query.city) {
    chips.push({
      key: "city",
      label: `City: ${
        query.city === UNKNOWN_CITY ? "Unknown (not recorded)" : query.city
      }`,
      href: buildDashboardHref(query, { city: null }, { resetPage: true }),
    });
  }

  const slot = timeSlotFromQuery(query);
  if (slot) {
    chips.push({
      key: "time",
      label: `Time: ${formatTimeSlotLabel(slot)}`,
      href: buildDashboardHref(
        query,
        { weekday: null, hour: null },
        { resetPage: true },
      ),
    });
  }

  if (query.status !== "all") {
    chips.push({
      key: "status",
      label: `Status: ${query.status}`,
      href: buildDashboardHref(query, { status: "all" }, { resetPage: true }),
    });
  }

  if (query.q) {
    chips.push({
      key: "search",
      label: `Search: "${query.q}"`,
      href: buildDashboardHref(query, { q: "" }, { resetPage: true }),
    });
  }

  return chips;
}

/** Convert a chosen range into the complete fallback query kept in URLs. */
export function withDateRange(
  query: DashboardQuery,
  from: string,
  to: string,
): DashboardQuery {
  const isValid =
    isDateWithinDataset(from) && isDateWithinDataset(to) && from <= to;
  return isValid
    ? { ...query, from, to }
    : { ...query, from: DEFAULT_FROM, to: DEFAULT_TO };
}

export function datasetBounds() {
  return {
    min: formatIsoDay(parseDay(DATASET_MIN_DATE) ?? 0),
    max: formatIsoDay(parseDay(DATASET_MAX_DATE) ?? 0),
  };
}
