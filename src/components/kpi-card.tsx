import { ArrowDown, ArrowUp, Info } from "lucide-react";
import type { KpiCardModel } from "@/lib/domain/metrics";

interface KpiCardProps {
  card: KpiCardModel;
  featured?: boolean;
}

export function KpiCard({ card, featured = false }: KpiCardProps) {
  const labelId = `kpi-${card.key}-label`;

  return (
    <article
      className={`kpi-card${featured ? " kpi-card--featured" : ""}`}
      aria-labelledby={labelId}
    >
      <div className="kpi-head">
        <h2 className="kpi-label" id={labelId}>
          {card.label}
        </h2>
        <span
          className="info-tip"
          role="note"
          tabIndex={0}
          aria-label={card.hint}
          title={card.hint}
        >
          <Info size={13} strokeWidth={2} aria-hidden="true" />
        </span>
      </div>

      <p className="kpi-value">{card.value}</p>

      <p className="kpi-foot">
        {card.delta ? (
          <span className={`kpi-delta kpi-delta--${card.delta.direction}`}>
            {card.delta.direction === "up" ? (
              <ArrowUp size={13} strokeWidth={2.8} aria-hidden="true" />
            ) : null}
            {card.delta.direction === "down" ? (
              <ArrowDown size={13} strokeWidth={2.8} aria-hidden="true" />
            ) : null}
            <span>{card.delta.text}</span>
          </span>
        ) : null}
        <span className="kpi-note">{card.note}</span>
      </p>
    </article>
  );
}
