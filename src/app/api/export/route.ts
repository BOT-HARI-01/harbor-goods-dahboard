import { NextResponse, type NextRequest } from "next/server";
import {
  exportFileName,
  serializeOrdersCsv,
} from "@/lib/domain/export";
import { resolveDateRange } from "@/lib/domain/dates";
import {
  parseDashboardQuery,
  validateFilterOptions,
  type RawSearchParams,
} from "@/lib/domain/query";
import { queryTableOrders } from "@/lib/domain/table";
import { timeSlotFromQuery } from "@/lib/domain/time";
import { getFilterOptions, getOrdersForPeriod } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const raw: RawSearchParams = {};
  request.nextUrl.searchParams.forEach((value, key) => {
    if (!(key in raw)) raw[key] = value;
  });

  const options = await getFilterOptions();
  const query = validateFilterOptions(parseDashboardQuery(raw), options);
  const range = resolveDateRange(query.from, query.to);
  const orders = await getOrdersForPeriod(
    query,
    range,
    "current",
    timeSlotFromQuery(query),
  );
  const matchingOrders = queryTableOrders(
    orders,
    { q: query.q, status: query.status },
    query.sort,
    query.dir,
  );
  // A zero-match filter still returns a valid, header-only CSV plus the count
  // header, while the dashboard disables the download button in that state.
  const csv = serializeOrdersCsv(matchingOrders);
  const filename = exportFileName(query.from, query.to);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Export-Count": String(matchingOrders.length),
    },
  });
}
