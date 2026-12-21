import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { LayoutGrid, List } from 'lucide-react';
import { listResources } from '../api/academic.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import Pager from '../components/Pager.jsx';
import ResourceCard from '../components/ResourceCard.jsx';
import { Breadcrumbs } from '../components/AeroMotion.jsx';
import { SlidingTabs } from '../components/AeroControls.jsx';
import { AeroBannerHeader } from '../components/AeroVisuals.jsx';

const VIEW_MODES = [
  { value: 'list', label: 'List', icon: <List className="h-3.5 w-3.5" aria-hidden="true" /> },
  { value: 'grid', label: 'Grid', icon: <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" /> },
];

export default function SectionPage() {
  const { sectionId } = useParams();
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState('list');
  const { data, error, loading, reload } = useAsync(() => listResources(sectionId, { page }), [sectionId, page]);

  const crumbs = [
    { label: 'Semesters', to: '/' },
    ...(data
      ? [
          { label: data.section.subjectName, to: `/subjects/${data.section.subjectId}` },
          { label: data.section.name },
        ]
      : []),
  ];

  return (
    <section>
      <Breadcrumbs items={crumbs} />

      {loading && <Loading variant={viewMode} count={5} label="Loading resources…" />}
      <ErrorMessage error={error} onRetry={reload} />

      {data && (
        <>
          <AeroBannerHeader className="mb-6 p-6 sm:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--text-muted)' }}>
                  {data.section.subjectName} · Section
                </p>
                <h1 className="font-display mt-2 text-3xl font-semibold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
                  {data.section.name}
                </h1>
                <p className="mt-2 text-sm tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  {data.pagination?.total ?? data.resources.length}{' '}
                  {(data.pagination?.total ?? data.resources.length) === 1 ? 'resource' : 'resources'}
                </p>
              </div>
              {data.resources.length > 0 && (
                <SlidingTabs
                  layoutId="section-view-mode"
                  label="View mode"
                  options={VIEW_MODES}
                  value={viewMode}
                  onChange={setViewMode}
                />
              )}
            </div>
          </AeroBannerHeader>

          {data.resources.length === 0 ? (
            <Empty
              title="No resources in this section"
              actionLabel={`Back to ${data.section.subjectName}`}
              actionTo={`/subjects/${data.section.subjectId}`}
            >
              Study files uploaded to {data.section.name} will appear here.
            </Empty>
          ) : (
            <>
              <div className={viewMode === 'grid' ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3' : 'space-y-3'}>
                {data.resources.map((r) => (
                  <ResourceCard key={r.id} resource={r} layout={viewMode} showContext={false} />
                ))}
              </div>
              <Pager pagination={data.pagination} onPageChange={setPage} />
            </>
          )}
        </>
      )}
    </section>
  );
}
