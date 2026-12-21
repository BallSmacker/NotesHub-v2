// Shared loading, error and empty states. Style them once here and every page follows.

export function Loading({ label = 'Loading…' }) {
  return <p role="status">{label}</p>;
}

export function ErrorMessage({ error, onRetry }) {
  if (!error) return null;
  return (
    <div role="alert">
      <p>{error.message}</p>
      {error.requestId && <p>Reference: {error.requestId}</p>}
      {onRetry && <button type="button" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Empty({ children }) {
  return <p>{children}</p>;
}
