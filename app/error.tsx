'use client';
export default function Problem({ reset }: { reset: () => void }) {
  return (
    <div className="wrap section">
      <h1>Something went wrong</h1>
      <p>Try opening this view again. Saved records remain on this computer.</p>
      <button className="btn primary" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
