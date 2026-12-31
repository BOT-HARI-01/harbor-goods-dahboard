"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { heatLevel } from "@/lib/domain/charts";
import type { HeatmapData } from "@/lib/domain/charts";
import { formatInteger, formatShare } from "@/lib/domain/format";
import { buildDashboardHref } from "@/lib/domain/query";
import type { TimeSlot } from "@/lib/domain/time";
import type { DashboardQuery } from "@/lib/domain/types";
import { EmptyChart } from "./empty-chart";

interface OrderHeatmapProps {
  data: HeatmapData;
  query: DashboardQuery;
  activeSlot: TimeSlot | null;
}

interface HoverState {
  day: number;
  hour: number;
  x: number;
  y: number;
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function hourRange(hour: number): string {
  return `${pad(hour)}:00-${pad(hour)}:59`;
}

function shareText(count: number, total: number): string {
  return formatShare(count, total);
}

export function OrderHeatmap({ data, query, activeSlot }: OrderHeatmapProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [hover, setHover] = useState<HoverState | null>(null);

  if (data.total === 0) {
    return (
      <EmptyChart message="There are no delivered or shipped orders to plot for this selection." />
    );
  }

  function showHover(day: number, hour: number, clientX: number, clientY: number) {
    const margin = 112;
    const x = Math.min(
      Math.max(clientX, margin),
      Math.max(margin, window.innerWidth - margin),
    );
    setHover({ day, hour, x, y: clientY });
  }

  function hideHover(day: number, hour: number) {
    setHover((current) =>
      current && current.day === day && current.hour === hour ? null : current,
    );
  }

  function toggleSlot(day: number, hour: number) {
    const isSelected =
      activeSlot?.weekday === day && activeSlot?.hour === hour;
    const patch = isSelected
      ? { weekday: null, hour: null }
      : { weekday: day, hour };
    startTransition(() => {
      router.push(buildDashboardHref(query, patch, { resetPage: true }), {
        scroll: false,
      });
    });
  }

  const hoverDay = hover ? data.days[hover.day] : null;
  const hoverCount =
    hover && hoverDay ? hoverDay.counts[hover.hour] : 0;
  const activeDay = activeSlot ? data.days[activeSlot.weekday] : null;
  const activeCount =
    activeSlot && activeDay ? activeDay.counts[activeSlot.hour] : 0;

  return (
    <div
      className={`heatmap-block${isPending ? " is-pending" : ""}`}
      aria-busy={isPending}
    >
      <p className="heatmap-readout" aria-hidden="true">
        {hover && hoverDay ? (
          <>
            <strong>
              {hoverDay.label}, {hourRange(hover.hour)}
            </strong>
            <span>
              {formatInteger(hoverCount)}{" "}
              {hoverCount === 1 ? "order" : "orders"} ·{" "}
              {shareText(hoverCount, data.total)} of plotted orders
            </span>
          </>
        ) : activeSlot && activeDay ? (
          <>
            <strong>
              Filtered to {activeDay.label}, {hourRange(activeSlot.hour)}
            </strong>
            <span>
              {formatInteger(activeCount)}{" "}
              {activeCount === 1 ? "order" : "orders"} ·{" "}
              {shareText(activeCount, data.total)} of plotted orders. Select the
              square again to clear.
            </span>
          </>
        ) : (
          <span>
            Hover or focus a square for exact counts and share. Select a square
            with orders to filter by weekday and hour.
          </span>
        )}
      </p>

      <div className="heatmap-scroll">
        <div
          className={`heatmap${activeSlot ? " has-selection" : ""}`}
          role="group"
          aria-label="Orders by weekday and hour. Select a square with orders to filter the dashboard."
          onMouseLeave={() => setHover(null)}
        >
          <div className="heatmap-row heatmap-row--hours" aria-hidden="true">
            <span className="heatmap-corner" />
            {HOURS.map((hour) => (
              <span className="heatmap-hour" key={hour}>
                {hour % 4 === 0 ? `${pad(hour)}:00` : ""}
              </span>
            ))}
          </div>

          {data.days.map((day, dayIndex) => (
            <div className="heatmap-row" key={day.label}>
              <span className="heatmap-day">{day.label}</span>
              {day.counts.map((count, hour) => {
                const level = heatLevel(count, data.max);
                const isSelected =
                  activeSlot?.weekday === dayIndex &&
                  activeSlot?.hour === hour;
                const isHovered =
                  hover?.day === dayIndex && hover?.hour === hour;
                const className = `heat-cell heat-level-${level}${
                  isSelected ? " is-selected" : ""
                }${isHovered ? " is-active" : ""}`;
                const summary = `${day.label}, ${hourRange(hour)}: ${formatInteger(
                  count,
                )} ${count === 1 ? "order" : "orders"}, ${shareText(
                  count,
                  data.total,
                )} of plotted orders`;

                if (count === 0) {
                  return (
                    <span
                      key={hour}
                      className={className}
                      aria-hidden="true"
                      title={summary}
                      onMouseEnter={(event) =>
                        showHover(dayIndex, hour, event.clientX, event.clientY)
                      }
                      onMouseMove={(event) =>
                        showHover(dayIndex, hour, event.clientX, event.clientY)
                      }
                      onMouseLeave={() => hideHover(dayIndex, hour)}
                    />
                  );
                }

                return (
                  <button
                    key={hour}
                    type="button"
                    className={className}
                    aria-pressed={isSelected}
                    aria-label={`${summary}. ${
                      isSelected
                        ? "Selected. Activate to clear this time filter."
                        : "Activate to filter the dashboard by this weekday and hour."
                    }`}
                    disabled={isPending}
                    onMouseEnter={(event) =>
                      showHover(dayIndex, hour, event.clientX, event.clientY)
                    }
                    onMouseMove={(event) =>
                      showHover(dayIndex, hour, event.clientX, event.clientY)
                    }
                    onMouseLeave={() => hideHover(dayIndex, hour)}
                    onFocus={(event) => {
                      const rect = event.currentTarget.getBoundingClientRect();
                      showHover(
                        dayIndex,
                        hour,
                        rect.left + rect.width / 2,
                        rect.top,
                      );
                    }}
                    onBlur={() => hideHover(dayIndex, hour)}
                    onClick={() => toggleSlot(dayIndex, hour)}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {hover && hoverDay ? (
        <div
          className={`heat-tooltip${hover.y < 120 ? " is-below" : ""}`}
          style={{ left: hover.x, top: hover.y }}
          role="tooltip"
          aria-hidden="true"
        >
          <p className="heat-tooltip-title">
            {hoverDay.label}, {hourRange(hover.hour)}
          </p>
          <div className="heat-tooltip-row">
            <span>Orders</span>
            <strong>
              {formatInteger(hoverCount)}{" "}
              {hoverCount === 1 ? "order" : "orders"}
            </strong>
          </div>
          <div className="heat-tooltip-row">
            <span>Share of plotted</span>
            <strong>{shareText(hoverCount, data.total)}</strong>
          </div>
        </div>
      ) : null}

      <div className="heatmap-legend" aria-hidden="true">
        <span>Fewer orders</span>
        <span className="heatmap-swatches">
          {[0, 1, 2, 3, 4].map((level) => (
            <span key={level} className={`heat-swatch heat-level-${level}`} />
          ))}
        </span>
        <span>More orders</span>
        <span className="heatmap-total">
          {formatInteger(data.total)} orders plotted
        </span>
      </div>

      <p className="chart-footnote">
        Click a square to filter the dashboard by weekday and hour. Based on
        Delivered and Shipped orders.
      </p>

      <div className="sr-only">
        <table>
          <caption>
            Delivered and shipped orders by weekday and hour of order, India time
          </caption>
          <thead>
            <tr>
              <th scope="col">Weekday</th>
              {HOURS.map((hour) => (
                <th scope="col" key={hour}>
                  {pad(hour)}:00
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.days.map((day) => (
              <tr key={day.label}>
                <th scope="row">{day.label}</th>
                {day.counts.map((count, hour) => (
                  <td key={hour}>{count}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
