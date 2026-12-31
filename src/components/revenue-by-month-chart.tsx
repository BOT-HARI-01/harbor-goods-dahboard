"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { niceAxis } from "@/lib/domain/charts";
import type {
  RevenueByMonthData,
  RevenueMonthPoint,
} from "@/lib/domain/charts";
import {
  formatAxisRupees,
  formatCompactRupees,
  formatRupees,
  type ComparisonDescription,
} from "@/lib/domain/format";
import { EmptyChart } from "./empty-chart";

interface RevenueByMonthChartProps {
  data: RevenueByMonthData;
  comparison: ComparisonDescription;
}

const CURRENT_COLOR = "#1f5fd6";
const PREVIOUS_COLOR = "#a3a79f";

export function RevenueByMonthChart({
  data,
  comparison,
}: RevenueByMonthChartProps) {
  if (data.currentOrderCount === 0) {
    return (
      <EmptyChart message="There are no delivered or shipped orders to chart for this selection." />
    );
  }

  const hasPrevious = data.previousOrderCount > 0;
  const highest = data.points.reduce(
    (value, point) => Math.max(value, point.current, point.previous),
    0,
  );
  const axis = niceAxis(highest);
  const currentTotal = data.points.reduce((sum, point) => sum + point.current, 0);
  const previousTotal = data.points.reduce(
    (sum, point) => sum + point.previous,
    0,
  );
  const firstLabel = data.points[0]?.label ?? "";
  const lastLabel = data.points[data.points.length - 1]?.label ?? "";
  const currentRangeLabel = comparison.currentLabel;
  const previousRangeLabel = comparison.previousInDataset
    ? comparison.previousLabel
    : "no earlier data in dataset";
  const summary = hasPrevious
    ? `Line chart of monthly revenue from ${firstLabel} to ${lastLabel}. This period (${currentRangeLabel}) is ${formatCompactRupees(
        currentTotal,
      )} and the previous period (${previousRangeLabel}) is ${formatCompactRupees(previousTotal)}.`
    : `Line chart of monthly revenue from ${firstLabel} to ${lastLabel}, totalling ${formatCompactRupees(
        currentTotal,
      )}. There is no prior-period data for ${previousRangeLabel}.`;

  return (
    <div className="chart-block">
      <ul className="chart-legend" aria-hidden="true">
        <li>
          <span
            className="legend-dot"
            style={{ backgroundColor: CURRENT_COLOR }}
          />
          <span>This period</span>
          <span className="legend-range">{currentRangeLabel}</span>
        </li>
        <li className={hasPrevious ? undefined : "is-muted"}>
          <span
            className="legend-dot"
            style={{ backgroundColor: PREVIOUS_COLOR }}
          />
          <span>Previous period</span>
          <span className="legend-range">{previousRangeLabel}</span>
        </li>
      </ul>

      <div className="chart-frame chart-frame--revenue" role="img" aria-label={summary}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data.points}
            margin={{ top: 10, right: 14, left: 0, bottom: 0 }}
          >
            <CartesianGrid vertical={false} stroke="#e8e4db" />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tickMargin={10}
              minTickGap={8}
              interval="preserveStartEnd"
              tick={{ fill: "#717973", fontSize: 12 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={62}
              domain={[0, axis.max]}
              ticks={axis.ticks}
              tick={{ fill: "#717973", fontSize: 11.5 }}
              tickFormatter={(value) => formatAxisRupees(Number(value))}
            />
            <Tooltip
              cursor={{ stroke: "#c8c3b8", strokeWidth: 1, strokeDasharray: "4 4" }}
              isAnimationActive={false}
              wrapperStyle={{ outline: "none" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const point = payload[0].payload as RevenueMonthPoint;

                return (
                  <div className="chart-tooltip">
                    <p className="tooltip-title">{point.label}</p>
                    <div className="tooltip-row">
                      <span
                        className="tooltip-dot"
                        style={{ backgroundColor: CURRENT_COLOR }}
                      />
                      <span>This period</span>
                      <strong>{formatRupees(point.current)}</strong>
                    </div>
                    {hasPrevious ? (
                      <>
                        <div className="tooltip-row">
                          <span
                            className="tooltip-dot"
                            style={{ backgroundColor: PREVIOUS_COLOR }}
                          />
                          <span>Previous period</span>
                          <strong>{formatRupees(point.previous)}</strong>
                        </div>
                        <p className="tooltip-note">
                          This period: {currentRangeLabel}
                          <br />
                          Previous period: {previousRangeLabel}
                        </p>
                      </>
                    ) : null}
                  </div>
                );
              }}
            />
            {hasPrevious ? (
              <Line
                type="monotone"
                dataKey="previous"
                name="Previous period"
                stroke={PREVIOUS_COLOR}
                strokeWidth={2}
                dot={false}
                activeDot={{
                  r: 4,
                  fill: PREVIOUS_COLOR,
                  stroke: "#fffdf9",
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
            ) : null}
            <Line
              type="monotone"
              dataKey="current"
              name="This period"
              stroke={CURRENT_COLOR}
              strokeWidth={2.5}
              dot={false}
              activeDot={{
                r: 5,
                fill: CURRENT_COLOR,
                stroke: "#fffdf9",
                strokeWidth: 2,
              }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <details className="data-details">
        <summary>View chart data</summary>
        <div className="data-table-scroll">
          <table className="data-table">
            <caption className="sr-only">
              Revenue by month for the current and previous period
            </caption>
            <thead>
              <tr>
                <th scope="col">Month</th>
                <th scope="col">Previous period ({previousRangeLabel})</th>
                <th scope="col">This period ({currentRangeLabel})</th>
              </tr>
            </thead>
            <tbody>
              {data.points.map((point) => (
                <tr key={point.key}>
                  <th scope="row">{point.label}</th>
                  <td>{hasPrevious ? formatRupees(point.previous) : "-"}</td>
                  <td>{formatRupees(point.current)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
