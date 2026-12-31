"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { channelColor } from "@/lib/chart-colors";
import { niceAxis } from "@/lib/domain/charts";
import type { OrdersByChannelData } from "@/lib/domain/charts";
import { formatInteger, formatShare } from "@/lib/domain/format";
import { buildDashboardHref } from "@/lib/domain/query";
import type { DashboardQuery } from "@/lib/domain/types";
import { EmptyChart } from "./empty-chart";

interface OrdersByChannelChartProps {
  data: OrdersByChannelData;
  query: DashboardQuery;
  activeChannel: string | null;
}

export function OrdersByChannelChart({
  data,
  query,
  activeChannel,
}: OrdersByChannelChartProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (data.orderCount === 0) {
    return (
      <EmptyChart message="There are no delivered or shipped orders in this selection." />
    );
  }

  function toggleChannel(channel: string) {
    const next = activeChannel === channel ? null : channel;
    startTransition(() => {
      router.push(
        buildDashboardHref(query, { channel: next }, { resetPage: true }),
        { scroll: false },
      );
    });
  }

  const axis = niceAxis(data.maxTotal, { integerOnly: true });
  const chartData = data.rows.map((row) => {
    const item: Record<string, string | number> = {
      label: row.label,
      total: row.total,
    };
    for (const channel of data.channels) {
      item[channel] = row.counts[channel] ?? 0;
    }
    return item;
  });
  const busiest = data.rows.reduce(
    (best, row) => (row.total > best.total ? row : best),
    data.rows[0],
  );
  const summary = `Stacked bar chart of monthly orders by channel: ${formatInteger(
    data.orderCount,
  )} delivered or shipped orders in total, with the busiest month at ${formatInteger(
    busiest?.total ?? 0,
  )} orders in ${busiest?.label ?? "the selected period"}. Select a legend item or bar segment to filter by channel.`;

  return (
    <div
      className={`chart-block${isPending ? " is-pending" : ""}`}
      aria-busy={isPending}
    >
      <ul className="chart-legend chart-legend--buttons" aria-label="Filter by channel">
        {data.channels.map((channel, index) => {
          const isActive = activeChannel === channel;
          return (
            <li key={channel}>
              <button
                type="button"
                className={`legend-button${isActive ? " is-active" : ""}`}
                aria-pressed={isActive}
                disabled={isPending}
                onClick={() => toggleChannel(channel)}
                title={
                  isActive
                    ? `Clear the ${channel} filter`
                    : `Filter the dashboard to ${channel} orders`
                }
              >
                <span
                  className="legend-dot"
                  style={{ backgroundColor: channelColor(channel, index) }}
                />
                {channel}
              </button>
            </li>
          );
        })}
      </ul>

      <div
        className="chart-frame chart-frame--channel"
        role="img"
        aria-label={summary}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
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
              width={42}
              allowDecimals={false}
              domain={[0, axis.max]}
              ticks={axis.ticks}
              tick={{ fill: "#717973", fontSize: 11.5 }}
            />
            <Tooltip
              cursor={{ fill: "rgba(24, 32, 28, 0.04)" }}
              isAnimationActive={false}
              wrapperStyle={{ outline: "none" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0].payload as Record<string, string | number>;
                const total = Number(row.total);
                const label = String(row.label);

                return (
                  <div className="chart-tooltip">
                    <p className="tooltip-title">
                      {label} <span>{formatInteger(total)} orders</span>
                    </p>
                    {data.channels.map((channel, index) => {
                      const count = Number(row[channel] ?? 0);
                      return (
                        <div className="tooltip-row" key={channel}>
                          <span
                            className="tooltip-dot"
                            style={{
                              backgroundColor: channelColor(channel, index),
                            }}
                          />
                          <span>{channel}</span>
                          <strong>{formatInteger(count)}</strong>
                          <span className="tooltip-share">
                            {formatShare(count, total)}
                          </span>
                        </div>
                      );
                    })}
                    <p className="tooltip-note">
                      {label} is {formatShare(total, data.orderCount)} of the{" "}
                      {formatInteger(data.orderCount)} orders in this chart.
                      Shares are of {label}.
                    </p>
                  </div>
                );
              }}
            />
            {data.channels.map((channel, index) => {
              const isActive = activeChannel === channel;
              return (
                <Bar
                  key={channel}
                  dataKey={channel}
                  stackId="orders"
                  fill={channelColor(channel, index)}
                  fillOpacity={
                    activeChannel && !isActive ? 0.28 : 1
                  }
                  stroke={isActive ? "#17201b" : undefined}
                  strokeWidth={isActive ? 1.5 : 0}
                  maxBarSize={28}
                  isAnimationActive={false}
                  className="channel-bar"
                  onClick={() => toggleChannel(channel)}
                />
              );
            })}
          </BarChart>
        </ResponsiveContainer>
      </div>

      <details className="data-details">
        <summary>View chart data</summary>
        <div className="data-table-scroll">
          <table className="data-table">
            <caption className="sr-only">
              Orders by month and channel, Delivered and Shipped only
            </caption>
            <thead>
              <tr>
                <th scope="col">Month</th>
                {data.channels.map((channel) => (
                  <th scope="col" key={channel}>
                    {channel}
                  </th>
                ))}
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.key}>
                  <th scope="row">{row.label}</th>
                  {data.channels.map((channel) => (
                    <td key={channel}>{formatInteger(row.counts[channel] ?? 0)}</td>
                  ))}
                  <td>{formatInteger(row.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
