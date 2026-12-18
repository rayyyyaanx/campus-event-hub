export function Loading({ rows = 3, label = 'Loading events' }) {
  return (
    <div className="stack" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="skeleton" style={{ height: 84 }} />
      ))}
    </div>
  );
}

export function Empty({ title, children, action }) {
  return (
    <div className="empty">
      <p className="serif" style={{ fontSize: '1.15rem', color: 'var(--ink)' }}>{title}</p>
      {children && <p className="small">{children}</p>}
      {action}
    </div>
  );
}

export function ErrorBlock({ error, onRetry }) {
  return (
    <div className="notice notice--error" role="alert">
      <p>{error}</p>
      {onRetry && (
        <button type="button" className="btn btn--secondary btn--sm" style={{ marginTop: 8 }} onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
