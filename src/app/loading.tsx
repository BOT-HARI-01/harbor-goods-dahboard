import { RotateCcw } from "lucide-react";

export default function Loading() {
  return (
    <main className="page-shell" aria-busy="true" aria-label="Loading dashboard">
      <header className="page-header">
        <div className="page-title-group">
          <p className="eyebrow">Sales dashboard</p>
          <h1>Harbor Goods sales</h1>
        </div>
        <p className="header-note">Loading the latest selection from the orders database.</p>
      </header>

      <div className="loading-panel" role="status">
        <span className="loading-icon" aria-hidden="true">
          <RotateCcw size={18} />
        </span>
        <div>
          <p className="loading-title">Preparing the dashboard</p>
          <p className="loading-copy">Fetching orders and recalculating the period comparison.</p>
        </div>
      </div>

      <div className="skeleton-grid" aria-hidden="true">
        {Array.from({ length: 5 }, (_, index) => (
          <div className="skeleton-card" key={index}>
            <span className="skeleton-line skeleton-line--short" />
            <span className="skeleton-line skeleton-line--value" />
            <span className="skeleton-line skeleton-line--medium" />
          </div>
        ))}
      </div>

      <div className="skeleton-charts" aria-hidden="true">
        <div className="skeleton-chart" />
        <div className="skeleton-chart" />
      </div>
    </main>
  );
}
