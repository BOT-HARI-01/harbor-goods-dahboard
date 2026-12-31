"use client";

import { RotateCcw } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="state-shell">
      <div className="state-card" role="alert">
        <p className="eyebrow">Harbor Goods sales</p>
        <h1>The dashboard could not load</h1>
        <p>
          The orders database did not answer. Check that the database is
          running, then try the request again.
        </p>
        {process.env.NODE_ENV === "development" ? (
          <pre className="state-error-detail">{error.message}</pre>
        ) : null}
        <button type="button" className="button button--primary" onClick={reset}>
          <RotateCcw size={15} aria-hidden="true" />
          Try again
        </button>
      </div>
    </main>
  );
}
