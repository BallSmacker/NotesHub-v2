import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { listSemesters, listSubjects, search } from '../api/academic.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import Pager from '../components/Pager.jsx';
import ResourceCard from '../components/ResourceCard.jsx';
import { RippleButton } from '../components/AeroControls.jsx';
import { AeroBannerHeader } from '../components/AeroVisuals.jsx';

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const semesterId = params.get('semesterId') ?? '';
  const subjectId = params.get('subjectId') ?? '';
  const page = Number(params.get('page') ?? 1);

  const [draft, setDraft] = useState(q);
  useEffect(() => {
    setDraft(q);
  }, [q]);

  const semesters = useAsync(listSemesters, []);
  const subjects = useAsync(
    () => (semesterId ? listSubjects(semesterId) : Promise.resolve(null)),
    [semesterId],
  );

  const { data, error, loading, reload } = useAsync(
    () =>
      q
        ? search({
            q,
            semesterId: semesterId || undefined,
            subjectId: subjectId || undefined,
            page,
          })
        : Promise.resolve(null),
    [q, semesterId, subjectId, page],
  );

  function updateParams(next) {
    const clean = {};
    if (next.q) clean.q = next.q;
    if (next.semesterId) clean.semesterId = next.semesterId;
    if (next.subjectId) clean.subjectId = next.subjectId;
    if (next.page && Number(next.page) > 1) clean.page = String(next.page);
    setParams(clean);
  }

  function onSubmit(event) {
    event.preventDefault();
    updateParams({ q: draft.trim(), semesterId, subjectId, page: 1 });
  }

  function clearFilters() {
    setDraft('');
    setParams({});
  }

  return (
    <section className="space-y-6">
      <AeroBannerHeader className="p-6 sm:p-8">
        <h1 className="font-display text-3xl font-semibold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
          Search library
        </h1>
        <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
          Search by title, topic, description, subject, or section name.
        </p>

        <form onSubmit={onSubmit} role="search" className="mt-6 space-y-4">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--text-subtle)' }}
                aria-hidden="true"
              />
              <input
                type="search"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Search notes, practicals, units…"
                aria-label="Search resources"
                className="aero-input !rounded-full !pl-11 !pr-4"
              />
            </div>
            <RippleButton type="submit" variant="primary" className="px-6 py-2.5">
              Search
            </RippleButton>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={semesterId}
              aria-label="Filter by semester"
              onChange={(e) => updateParams({ q: draft.trim() || q, semesterId: e.target.value, subjectId: '', page: 1 })}
              className="aero-input !w-auto min-w-[170px] !rounded-full !py-2 text-sm"
            >
              <option value="">All semesters</option>
              {semesters.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            {semesterId && (
              <select
                value={subjectId}
                aria-label="Filter by subject"
                onChange={(e) => updateParams({ q: draft.trim() || q, semesterId, subjectId: e.target.value, page: 1 })}
                className="aero-input !w-auto min-w-[170px] !rounded-full !py-2 text-sm"
              >
                <option value="">All subjects</option>
                {subjects.data?.subjects?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}

            {(q || semesterId || subjectId) && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear filters
              </button>
            )}
          </div>
        </form>
      </AeroBannerHeader>

      {loading && <Loading variant="list" count={5} label="Searching resources…" />}
      <ErrorMessage error={error} onRetry={reload} />

      {!q && !loading && (
        <Empty title="Start a search" actionLabel="Browse semesters" actionTo="/">
          Type a keyword above to find lecture notes, PDFs, or practical guides across the library.
        </Empty>
      )}

      {q && data && data.resources.length === 0 && (
        <Empty title="No matching resources" actionLabel="Clear search" onAction={clearFilters}>
          No resources match “{q}”. Try shorter keywords or remove semester filters.
        </Empty>
      )}

      {data && data.resources.length > 0 && (
        <>
          <p className="text-sm tabular-nums" style={{ color: 'var(--text-muted)' }}>
            Showing <strong style={{ color: 'var(--text-primary)' }}>{data.resources.length}</strong> of{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{data.pagination?.total ?? data.resources.length}</strong>{' '}
            results for “{q}”
          </p>
          <div className="space-y-3">
            {data.resources.map((r) => (
              <ResourceCard key={r.id} resource={r} layout="list" showContext />
            ))}
          </div>
          <Pager
            pagination={data.pagination}
            onPageChange={(p) => updateParams({ q, semesterId, subjectId, page: p })}
          />
        </>
      )}
    </section>
  );
}
