import { ArrowDown, ArrowUp, Info } from "lucide-react";
import type { KpiCardModel, KpiDetailBlock } from "@/lib/domain/metrics";

interface KpiCardProps {
  card: KpiCardModel;
  featured?: boolean;
}

function DetailBlock({
  block,
  tone,
}: {
  block: KpiDetailBlock;
  tone: "current" | "previous";
}) {
  return (
    <div className={`kpi-detail-block kpi-detail-block--${tone}`}>
      <p className="kpi-detail-label">{block.label}</p>
      {block.rows.length > 0 ? (
        <div className="kpi-detail-rows">
          {block.rows.map((row) => (
            <div className="kpi-detail-row" key={row.label}>
              <span>{row.label}</span>
              <strong>{row.value}</strong>
            </div>
          ))}
        </div>
      ) : null}
      <p className="kpi-detail-result">{block.result}</p>
    </div>
  );
}

export function KpiCard({ card, featured = false }: KpiCardProps) {
  const labelId = `kpi-${card.key}-label`;
  const infoId = `kpi-${card.key}-info`;

  return (
    <article
      className={`kpi-card${featured ? " kpi-card--featured" : ""}`}
      aria-labelledby={labelId}
    >
      <div className="kpi-head">
        <h2 className="kpi-label" id={labelId}>
          {card.label}
        </h2>
        <div className="kpi-info">
          <button
            type="button"
            className="info-tip"
            aria-label={card.infoLabel}
            aria-describedby={infoId}
          >
            <Info size={13} strokeWidth={2} aria-hidden="true" />
          </button>
          <div className="kpi-popover" id={infoId} role="tooltip">
            <p className="kpi-popover-title">{card.label}</p>
            <p className="kpi-popover-hint">{card.hint}</p>

            <DetailBlock block={card.details.current} tone="current" />
            <DetailBlock block={card.details.previous} tone="previous" />

            <div className="kpi-detail-block kpi-detail-block--delta">
              <p className="kpi-detail-label">{card.details.delta.title}</p>
              <div className="kpi-detail-notes">
                {card.details.delta.rows.map((row) => (
                  <p className="kpi-detail-note" key={row}>
                    {row}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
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
