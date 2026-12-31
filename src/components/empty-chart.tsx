import { ChartNoAxesColumn } from "lucide-react";

interface EmptyChartProps {
  message?: string;
}

export function EmptyChart({
  message = "There are no delivered or shipped orders in this selection.",
}: EmptyChartProps) {
  return (
    <div className="chart-empty">
      <span className="chart-empty-icon" aria-hidden="true">
        <ChartNoAxesColumn size={20} strokeWidth={1.9} />
      </span>
      <div>
        <p className="chart-empty-title">Nothing to chart yet</p>
        <p className="chart-empty-copy">{message}</p>
      </div>
    </div>
  );
}
