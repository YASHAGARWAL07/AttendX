import type { ReactNode } from 'react';

export const Loader = () => (
  <div className="skeleton-page" role="status" aria-label="Loading">
    <div className="skeleton skeleton-title" />
    <div className="skeleton skeleton-summary" />
    <div className="skeleton-grid">
      <div className="skeleton skeleton-card" />
      <div className="skeleton skeleton-card" />
      <div className="skeleton skeleton-card" />
    </div>
  </div>
);

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="center">
      <p>{message}</p>
      <button className="button" onClick={onRetry}>Try again</button>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card empty">
      <h3>{title}</h3>
      {children}
    </div>
  );
}
