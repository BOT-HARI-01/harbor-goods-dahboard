import { Prisma } from "@prisma/client";
import { CHANNEL_ORDER, UNKNOWN_CITY } from "@/lib/domain/constants";
import type { DateRange } from "@/lib/domain/dates";
import { cityDatabaseValue } from "@/lib/domain/query";
import { filterOrdersByTimeSlot, type TimeSlot } from "@/lib/domain/time";
import type { DashboardQuery, FilterOptions, Order } from "@/lib/domain/types";
import { prisma } from "./db";

type FilterFields = Pick<DashboardQuery, "channel" | "category" | "city">;

function buildOrderWhere(
  filters: FilterFields,
  start: Date,
  endExclusive: Date,
): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {
    orderedAt: { gte: start, lt: endExclusive },
  };

  if (filters.channel) where.channel = filters.channel;
  if (filters.category) where.category = filters.category;

  const city = cityDatabaseValue(filters.city);
  if (city !== undefined) where.city = city;

  return where;
}

export async function getOrdersForPeriod(
  filters: FilterFields,
  range: DateRange,
  period: "current" | "previous",
  timeSlot: TimeSlot | null = null,
): Promise<Order[]> {
  const where =
    period === "current"
      ? buildOrderWhere(filters, range.start, range.endExclusive)
      : buildOrderWhere(filters, range.previousStart, range.previousEndExclusive);

  const orders = await prisma.order.findMany({
    where,
    orderBy: [{ orderedAt: "asc" }, { orderId: "asc" }],
  });

  return filterOrdersByTimeSlot(orders, timeSlot);
}

export interface ImportReportSummary {
  sourceRows: number;
  importedOrders: number;
  duplicateRows: number;
  blankCityOrders: number;
}

/** Summary written by the seed, or null if the database has no report yet. */
export async function getImportReport(): Promise<ImportReportSummary | null> {
  return prisma.importReport.findUnique({
    where: { id: 1 },
    select: {
      sourceRows: true,
      importedOrders: true,
      duplicateRows: true,
      blankCityOrders: true,
    },
  });
}

/** Filter values come from the database so the controls follow the imported data. */
export async function getFilterOptions(): Promise<FilterOptions> {
  const [channelRows, categoryRows, cityRows] = await Promise.all([
    prisma.order.findMany({
      distinct: ["channel"],
      select: { channel: true },
    }),
    prisma.order.findMany({
      distinct: ["category"],
      select: { category: true },
      orderBy: { category: "asc" },
    }),
    prisma.order.findMany({
      distinct: ["city"],
      select: { city: true },
    }),
  ]);

  const presentChannels = new Set(channelRows.map((row) => row.channel));
  const channels = [
    ...CHANNEL_ORDER.filter((channel) => presentChannels.has(channel)),
    ...Array.from(presentChannels)
      .filter(
        (channel) => !(CHANNEL_ORDER as readonly string[]).includes(channel),
      )
      .sort((a, b) => a.localeCompare(b)),
  ];

  const cityNames = cityRows
    .map((row) => row.city)
    .filter((city): city is string => city !== null)
    .sort((a, b) => a.localeCompare(b));
  const hasUnknownCity = cityRows.some((row) => row.city === null);

  return {
    channels,
    categories: categoryRows.map((row) => row.category),
    cities: hasUnknownCity ? [...cityNames, UNKNOWN_CITY] : cityNames,
  };
}
