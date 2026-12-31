import Link from "next/link";
import { X } from "lucide-react";
import { buildActiveFilterChips } from "@/lib/domain/query";
import type { DashboardQuery } from "@/lib/domain/types";

interface ActiveFiltersProps {
  query: DashboardQuery;
}

/** Removable chips for every active filter, including chart cross-filters. */
export function ActiveFilters({ query }: ActiveFiltersProps) {
  const chips = buildActiveFilterChips(query);
  if (chips.length === 0) return null;

  return (
    <div className="active-filters" aria-label="Active filters">
      <span className="active-filters-label">Filtered by</span>
      <ul className="active-filters-list">
        {chips.map((chip) => (
          <li key={chip.key}>
            <Link
              className="filter-chip"
              href={chip.href}
              scroll={false}
              title={`Remove ${chip.label}`}
            >
              <span>{chip.label}</span>
              <X size={12} strokeWidth={2.4} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <Link className="filter-clear" href="/" scroll={false}>
        Clear all
      </Link>
    </div>
  );
}
