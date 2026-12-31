"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Download, Search, X } from "lucide-react";
import { ORDER_STATUS_LABELS } from "@/lib/domain/constants";
import { buildDashboardHref, buildExportHref } from "@/lib/domain/query";
import {
  ORDER_STATUSES,
  type DashboardQuery,
  type OrderStatus,
} from "@/lib/domain/types";

interface TableControlsProps {
  query: DashboardQuery;
  matchingCount: number;
}

export function TableControls({ query, matchingCount }: TableControlsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState(query.q);

  function navigate(patch: Partial<DashboardQuery>) {
    startTransition(() => {
      router.push(buildDashboardHref(query, patch, { resetPage: true }), {
        scroll: false,
      });
    });
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextSearch = search.trim();
    if (nextSearch === query.q) {
      setSearch(nextSearch);
      return;
    }
    navigate({ q: nextSearch });
  }

  function clearSearch() {
    setSearch("");
    if (query.q) navigate({ q: "" });
  }

  return (
    <div
      className={`table-controls${isPending ? " is-pending" : ""}`}
      aria-busy={isPending}
    >
      <form
        className="search-box"
        role="search"
        aria-label="Search orders by order ID"
        onSubmit={handleSearchSubmit}
      >
        <button type="submit" className="search-submit" aria-label="Search">
          <Search size={16} aria-hidden="true" />
        </button>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search order ID"
          aria-label="Search order ID"
          autoComplete="off"
          spellCheck={false}
          maxLength={80}
        />
        {search ? (
          <button
            type="button"
            className="search-clear"
            aria-label="Clear search text"
            onClick={clearSearch}
          >
            <X size={14} aria-hidden="true" />
          </button>
        ) : null}
      </form>

      <label className="status-filter">
        <span className="status-prefix">Status</span>
        <select
          value={query.status}
          disabled={isPending}
          aria-label="Filter table by status"
          onChange={(event) =>
            navigate({
              status: event.target.value as OrderStatus | "all",
            })
          }
        >
          <option value="all">All</option>
          {ORDER_STATUSES.map((status) => (
            <option key={status} value={status}>
              {ORDER_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
        <ChevronDown size={14} aria-hidden="true" />
      </label>

      {matchingCount > 0 ? (
        <a
          className="button button--secondary"
          href={buildExportHref(query)}
          download
          title={`Export all ${matchingCount} matching orders as CSV (dashboard filters, search, status and sort applied)`}
        >
          <Download size={15} aria-hidden="true" />
          Export CSV
        </a>
      ) : (
        <span
          className="button button--secondary is-disabled"
          aria-disabled="true"
          title="No matching orders to export"
        >
          <Download size={15} aria-hidden="true" />
          Export CSV
        </span>
      )}
    </div>
  );
}
