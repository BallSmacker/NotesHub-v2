import { useEffect, useState } from 'react';
import { Bookmark, Search } from 'lucide-react';
import { listBookmarks, removeBookmark } from '../api/student.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import Pager from '../components/Pager.jsx';
import ResourceCard from '../components/ResourceCard.jsx';
import { formatRelativeDate } from '../components/format.js';
import { useToast } from '../components/ToastProvider.jsx';
import { AeroBannerHeader } from '../components/AeroVisuals.jsx';

export default function BookmarksPage() {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('');
  const toast = useToast();
  const { data, error, loading, reload } = useAsync(() => listBookmarks({ page }), [page]);
  const [actionError, setActionError] = useState(null);
  const [hiddenIds, setHiddenIds] = useState(() => new Set());

  useEffect(() => {
    setHiddenIds(new Set());
  }, [data]);

  // Optimistic removal (#35) with rollback on API failure.
  async function handleRemove(resourceId, title) {
    setActionError(null);
    setHiddenIds((prev) => new Set(prev).add(resourceId));
    try {
      await removeBookmark(resourceId);
      toast.info(`Removed "${title}" from bookmarks.`);
      reload();
    } catch (err) {
      setHiddenIds((prev) => {
        const next = new Set(prev);
        next.delete(resourceId);
        return next;
      });
      setActionError(err);
      toast.error(err.message || 'Could not remove bookmark.');
      throw err;
    }
  }

  const visible = (data?.bookmarks ?? []).filter((b) => {
    if (hiddenIds.has(b.id)) return false;
    const term = filter.trim().toLowerCase();
    if (!term) return true;
    return (
      b.title.toLowerCase().includes(term) ||
      (b.subject?.name || '').toLowerCase().includes(term) ||
      (b.semester?.name || '').toLowerCase().includes(term)
    );
  });

  return (
    <section className="space-y-6">
      <AeroBannerHeader className="p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--text-muted)' }}>
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            Saved library
          </p>
          <h1 className="font-display mt-2 text-3xl font-semibold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
            Bookmarks
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
            Quick access to notes you saved for exam revision and reading later.
          </p>
        </div>

        {(data?.bookmarks?.length ?? 0) > 0 && (
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--text-subtle)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter bookmarks…"
              aria-label="Filter bookmarks"
              className="aero-input w-56 !rounded-full !py-2 !pl-10 !pr-4 text-sm"
            />
          </div>
        )}
        </div>
      </AeroBannerHeader>

      {loading && <Loading variant="list" count={4} label="Loading bookmarks…" />}
      <ErrorMessage error={error} onRetry={reload} />
      <ErrorMessage error={actionError} />

      {!loading && !error && data && data.bookmarks.length === 0 && (
        <Empty title="No bookmarks yet" actionLabel="Browse semesters" actionTo="/">
          Save any resource while browsing and it will appear here for quick access.
        </Empty>
      )}

      {!loading && data && data.bookmarks.length > 0 && visible.length === 0 && (
        <Empty title="No matching bookmarks" actionLabel="Clear filter" onAction={() => setFilter('')}>
          No saved resources match “{filter}”.
        </Empty>
      )}

      {visible.length > 0 && (
        <>
          <div className="space-y-3">
            {visible.map((b) => (
              <ResourceCard
                key={b.id}
                resource={b}
                layout="list"
                showContext
                bookmarked
                extraMeta={b.bookmarkedAt ? `Saved ${formatRelativeDate(b.bookmarkedAt)}` : undefined}
                onToggleBookmark={() => handleRemove(b.id, b.title)}
              />
            ))}
          </div>
          <Pager pagination={data.pagination} onPageChange={setPage} />
        </>
      )}
    </section>
  );
}
