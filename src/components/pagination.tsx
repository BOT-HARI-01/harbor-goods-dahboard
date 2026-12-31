import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatInteger } from "@/lib/domain/format";
import { buildDashboardHref } from "@/lib/domain/query";
import { getPageItems, type Pagination } from "@/lib/domain/table";
import type { DashboardQuery } from "@/lib/domain/types";

interface OrderPaginationProps {
  query: DashboardQuery;
  pagination: Pagination;
}

export function OrderPagination({ query, pagination }: OrderPaginationProps) {
  if (pagination.totalPages <= 1) return null;

  const current = pagination.page;
  const total = pagination.totalPages;
  const hrefFor = (page: number) => buildDashboardHref(query, { page });
  const items = getPageItems(current, total);

  return (
    <nav className="pagination" aria-label="Orders pagination">
      {current > 1 ? (
        <Link
          className="page-arrow"
          href={hrefFor(current - 1)}
          scroll={false}
          rel="prev"
        >
          <ChevronLeft size={15} aria-hidden="true" />
          Previous
        </Link>
      ) : (
        <span className="page-arrow is-disabled" aria-disabled="true">
          <ChevronLeft size={15} aria-hidden="true" />
          Previous
        </span>
      )}

      <span className="page-numbers">
        {items.map((item, index) =>
          item === "gap" ? (
            <span className="page-gap" key={`gap-${index}`} aria-hidden="true">
              ...
            </span>
          ) : (
            <Link
              key={item}
              className={`page-number${item === current ? " is-current" : ""}`}
              href={hrefFor(item)}
              scroll={false}
              aria-label={`Page ${item}`}
              aria-current={item === current ? "page" : undefined}
            >
              {formatInteger(item)}
            </Link>
          ),
        )}
      </span>

      {current < total ? (
        <Link
          className="page-arrow"
          href={hrefFor(current + 1)}
          scroll={false}
          rel="next"
        >
          Next
          <ChevronRight size={15} aria-hidden="true" />
        </Link>
      ) : (
        <span className="page-arrow is-disabled" aria-disabled="true">
          Next
          <ChevronRight size={15} aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
