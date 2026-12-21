import { Link } from 'react-router-dom';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { RippleButton } from './AeroControls.jsx';

// Micro-interactions #7 (Skeleton handoff) + #22 (Soft shimmer) + #25 (Living empty states).

export function Loading({ label = 'Loading…', variant = 'grid', count = 6 }) {
  if (variant === 'inline') {
    return (
      <div role="status" className="flex items-center gap-3 py-6 text-sm" style={{ color: 'var(--text-muted)' }}>
        <span className="aero-shimmer h-4 w-4 rounded-full" aria-hidden="true" />
        <span>{label}</span>
      </div>
    );
  }

  if (variant === 'list') {
    return (
      <div role="status" aria-label={label} className="space-y-3">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="aero-card flex items-center gap-4 rounded-2xl p-4">
            <div className="aero-shimmer h-11 w-11 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="aero-shimmer h-4 w-2/5 rounded-md" />
              <div className="aero-shimmer h-3 w-3/5 rounded-md" />
            </div>
            <div className="aero-shimmer hidden h-8 w-20 rounded-full sm:block" />
          </div>
        ))}
        <span className="sr-only">{label}</span>
      </div>
    );
  }

  if (variant === 'detail') {
    return (
      <div role="status" aria-label={label} className="aero-glass rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="aero-shimmer h-3.5 w-48 rounded-md" />
        <div className="aero-shimmer h-9 w-3/4 rounded-lg" />
        <div className="aero-shimmer h-4 w-full max-w-xl rounded-md" />
        <div className="aero-shimmer h-4 w-2/3 max-w-md rounded-md" />
        <div className="flex gap-3 pt-2">
          <div className="aero-shimmer h-10 w-32 rounded-full" />
          <div className="aero-shimmer h-10 w-36 rounded-full" />
        </div>
        <span className="sr-only">{label}</span>
      </div>
    );
  }

  return (
    <div role="status" aria-label={label} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="aero-card rounded-2xl p-5 space-y-4">
          <div className="aero-shimmer h-11 w-11 rounded-xl" />
          <div className="space-y-2">
            <div className="aero-shimmer h-5 w-3/5 rounded-md" />
            <div className="aero-shimmer h-3.5 w-2/5 rounded-md" />
          </div>
        </div>
      ))}
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function ErrorMessage({ error, onRetry }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="my-4 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"
      style={{
        background: 'var(--danger-bg)',
        borderColor: 'var(--danger-border)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--danger)' }} aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-medium">{error.message}</p>
          {error.requestId && (
            <p className="mt-1 font-mono text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              Reference: {error.requestId}
            </p>
          )}
        </div>
      </div>
      {onRetry && (
        <RippleButton variant="secondary" onClick={onRetry} className="self-start sm:self-center">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Try again
        </RippleButton>
      )}
    </div>
  );
}

export function Empty({ children, title, actionLabel, actionTo, onAction }) {
  return (
    <div className="aero-glass aero-sheen flex flex-col items-center justify-center overflow-hidden rounded-[1.85rem] px-6 py-12 text-center sm:py-16">
      <div className="relative mb-6 flex h-24 w-28 items-center justify-center">
        <span
          aria-hidden="true"
          className="aero-bubble aero-bubble-drift absolute left-2 top-2 h-6 w-6 opacity-80"
          style={{ animationDelay: '-2.2s' }}
        />
        <span
          aria-hidden="true"
          className="aero-bubble aero-bubble-drift absolute bottom-2 right-1 h-4 w-4 opacity-75"
          style={{ animationDelay: '-5s' }}
        />
        <div className="aero-bubble aero-float relative flex h-20 w-20 items-center justify-center">
          <svg viewBox="0 0 48 48" className="relative z-10 h-10 w-10 drop-shadow-[0_2px_4px_rgba(0,60,120,0.22)]" fill="none" aria-hidden="true">
            <path
              d="M8 14C8 11.2 10.2 9 13 9C16.6 9 20.1 10.5 24 13.2C27.9 10.5 31.4 9 35 9C37.8 9 40 11.2 40 14V32C40 33.7 38.6 35 37 35H33C29.4 35 26.2 36.2 24 38C21.8 36.2 18.6 35 15 35H11C9.4 35 8 33.7 8 32V14Z"
              style={{ fill: 'var(--surface-elevated)', stroke: 'var(--accent-text)' }}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path d="M24 13.5V37" style={{ stroke: 'var(--accent-text)' }} strokeWidth="1.9" strokeLinecap="round" />
          </svg>
        </div>
      </div>
      {title && (
        <h3 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
          {title}
        </h3>
      )}
      <p className="mt-1.5 max-w-md text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        {children}
      </p>
      {actionLabel && actionTo && (
        <Link to={actionTo} className="aero-btn-secondary mt-6 rounded-full px-5 py-2.5 text-sm">
          {actionLabel}
        </Link>
      )}
      {actionLabel && onAction && !actionTo && (
        <RippleButton variant="secondary" onClick={onAction} className="mt-6">
          {actionLabel}
        </RippleButton>
      )}
    </div>
  );
}
