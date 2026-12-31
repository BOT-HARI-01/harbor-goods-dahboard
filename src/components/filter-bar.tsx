"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ChevronDown, RotateCcw } from "lucide-react";
import {
  DATASET_MAX_DATE,
  DATASET_MIN_DATE,
  PRESETS,
  UNKNOWN_CITY,
} from "@/lib/domain/constants";
import {
  buildDashboardHref,
  getActivePreset,
  hasActiveView,
} from "@/lib/domain/query";
import type { DashboardQuery, FilterOptions } from "@/lib/domain/types";

interface FilterBarProps {
  query: DashboardQuery;
  options: FilterOptions;
}

export function FilterBar({ query, options }: FilterBarProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const activePreset = getActivePreset(query);

  function navigate(patch: Partial<DashboardQuery>) {
    startTransition(() => {
      router.push(buildDashboardHref(query, patch, { resetPage: true }), {
        scroll: false,
      });
    });
  }

  function handleFrom(value: string) {
    if (!value) return;
    if (value > query.to) navigate({ from: value, to: value });
    else navigate({ from: value });
  }

  function handleTo(value: string) {
    if (!value) return;
    if (value < query.from) navigate({ from: value, to: value });
    else navigate({ to: value });
  }

  return (
    <section
      className={`filter-bar${isPending ? " is-pending" : ""}`}
      aria-label="Dashboard filters"
      aria-busy={isPending}
    >
      <div className="filter-field filter-field--period">
        <span className="field-label">Period</span>
        <div className="period-controls">
          <div className="preset-group" role="group" aria-label="Quick periods">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`preset-button${activePreset === preset.id ? " is-active" : ""}`}
                aria-pressed={activePreset === preset.id}
                disabled={isPending}
                onClick={() => navigate({ from: preset.from, to: preset.to })}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="date-range">
            <input
              type="date"
              name="from"
              className="date-input"
              aria-label="Start date"
              value={query.from}
              min={DATASET_MIN_DATE}
              max={query.to}
              disabled={isPending}
              onChange={(event) => handleFrom(event.target.value)}
            />
            <span className="date-separator" aria-hidden="true">
              to
            </span>
            <input
              type="date"
              name="to"
              className="date-input"
              aria-label="End date"
              value={query.to}
              min={query.from}
              max={DATASET_MAX_DATE}
              disabled={isPending}
              onChange={(event) => handleTo(event.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="filter-field">
        <label className="field-label" htmlFor="channel-filter">
          Channel
        </label>
        <div className="select-wrap">
          <select
            id="channel-filter"
            value={query.channel ?? ""}
            disabled={isPending}
            onChange={(event) =>
              navigate({ channel: event.target.value || null })
            }
          >
            <option value="">All channels</option>
            {options.channels.map((channel) => (
              <option key={channel} value={channel}>
                {channel}
              </option>
            ))}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </div>
      </div>

      <div className="filter-field filter-field--category">
        <label className="field-label" htmlFor="category-filter">
          Category
        </label>
        <div className="select-wrap">
          <select
            id="category-filter"
            value={query.category ?? ""}
            disabled={isPending}
            onChange={(event) =>
              navigate({ category: event.target.value || null })
            }
          >
            <option value="">All categories</option>
            {options.categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </div>
      </div>

      <div className="filter-field">
        <label className="field-label" htmlFor="city-filter">
          City
        </label>
        <div className="select-wrap">
          <select
            id="city-filter"
            value={query.city ?? ""}
            disabled={isPending}
            onChange={(event) => navigate({ city: event.target.value || null })}
          >
            <option value="">All cities</option>
            {options.cities.map((city) => (
              <option key={city} value={city}>
                {city === UNKNOWN_CITY ? "Unknown (not recorded)" : city}
              </option>
            ))}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </div>
      </div>

      {hasActiveView(query) ? (
        <Link href="/" className="filter-reset" scroll={false}>
          <RotateCcw size={14} aria-hidden="true" />
          Reset filters
        </Link>
      ) : (
        <span className="filter-reset filter-reset--placeholder" aria-hidden="true" />
      )}
    </section>
  );
}
