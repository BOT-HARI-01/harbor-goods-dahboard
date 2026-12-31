export const MS_PER_DAY = 86_400_000;

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/;

function buildUtcDate(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
): number | null {
  const value = Date.UTC(year, month - 1, day, hour, minute);
  const date = new Date(value);

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    date.getUTCHours() !== hour ||
    date.getUTCMinutes() !== minute
  ) {
    return null;
  }

  return value;
}

/** Parse YYYY-MM-DD into a UTC midnight timestamp, or null if invalid. */
export function parseDay(value: string): number | null {
  const match = DAY_PATTERN.exec(value);
  if (!match) return null;

  return buildUtcDate(Number(match[1]), Number(match[2]), Number(match[3]));
}

/**
 * Parse "YYYY-MM-DD HH:mm" as a wall-clock date and time in India.
 * The value is stored as UTC components so it never shifts with the server timezone.
 */
export function parseNaiveDateTime(value: string): number | null {
  const match = DATE_TIME_PATTERN.exec(value);
  if (!match) return null;

  return buildUtcDate(
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
  );
}

export function addDays(day: number, amount: number): number {
  return day + amount * MS_PER_DAY;
}

/** The calendar day of a stored timestamp, as a UTC midnight timestamp. */
export function dayOf(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function formatIsoDay(day: number): string {
  return new Date(day).toISOString().slice(0, 10);
}

export function monthKeyOf(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function monthKeyOfDay(day: number): string {
  const date = new Date(day);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export interface DateRange {
  from: string;
  to: string;
  fromDay: number;
  toDay: number;
  days: number;
  start: Date;
  endExclusive: Date;
  previousFrom: string;
  previousTo: string;
  previousFromDay: number;
  previousToDay: number;
  previousStart: Date;
  previousEndExclusive: Date;
}

/**
 * Turn inclusive calendar dates into query boundaries.
 * The previous period is the same number of days directly before the selected range.
 */
export function resolveDateRange(from: string, to: string): DateRange {
  const fromDay = parseDay(from);
  const toDay = parseDay(to);

  if (fromDay === null || toDay === null || fromDay > toDay) {
    throw new Error(`Invalid date range: ${from} to ${to}`);
  }

  const days = Math.round((toDay - fromDay) / MS_PER_DAY) + 1;
  const previousFromDay = addDays(fromDay, -days);
  const previousToDay = addDays(fromDay, -1);

  return {
    from,
    to,
    fromDay,
    toDay,
    days,
    start: new Date(fromDay),
    endExclusive: new Date(addDays(toDay, 1)),
    previousFrom: formatIsoDay(previousFromDay),
    previousTo: formatIsoDay(previousToDay),
    previousFromDay,
    previousToDay,
    previousStart: new Date(previousFromDay),
    previousEndExclusive: new Date(fromDay),
  };
}
