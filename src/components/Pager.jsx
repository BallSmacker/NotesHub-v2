import { ChevronLeft, ChevronRight } from 'lucide-react';
import { RippleButton } from './AeroControls.jsx';

// Previous / next controls for any list returning a `pagination` object from the API.
export default function Pager({ pagination, onPageChange }) {
  if (!pagination || pagination.totalPages <= 1) return null;
  const { page, totalPages, total } = pagination;
  return (
    <nav
      aria-label="Pagination"
      className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-glass-soft)] px-4 py-3"
    >
      <span className="text-xs tabular-nums sm:text-sm" style={{ color: 'var(--text-muted)' }}>
        Page <strong style={{ color: 'var(--text-primary)' }}>{page}</strong> of{' '}
        <strong style={{ color: 'var(--text-primary)' }}>{totalPages}</strong>
        {typeof total === 'number' && (
          <>
            {' '}
            <span aria-hidden="true">·</span> {total.toLocaleString()} items
          </>
        )}
      </span>
      <div className="flex items-center gap-2">
        <RippleButton
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="px-3.5 py-1.5 text-xs sm:text-sm"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Previous
        </RippleButton>
        <RippleButton
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="px-3.5 py-1.5 text-xs sm:text-sm"
        >
          Next
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </RippleButton>
      </div>
    </nav>
  );
}
