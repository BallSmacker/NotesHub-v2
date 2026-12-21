import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Layers } from 'lucide-react';
import { listSections } from '../api/academic.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import { Breadcrumbs, TiltCard } from '../components/AeroMotion.jsx';
import { AeroBannerHeader, AeroOrbIcon } from '../components/AeroVisuals.jsx';
import { getCardTint } from '../components/format.js';

export default function SubjectPage() {
  const { subjectId } = useParams();
  const { data, error, loading, reload } = useAsync(() => listSections(subjectId), [subjectId]);

  const crumbs = [
    { label: 'Semesters', to: '/' },
    ...(data
      ? [
          { label: data.subject.semesterName, to: `/semesters/${data.subject.semesterId}` },
          { label: data.subject.name },
        ]
      : []),
  ];

  return (
    <section>
      <Breadcrumbs items={crumbs} />

      {loading && <Loading variant="grid" count={4} label="Loading sections…" />}
      <ErrorMessage error={error} onRetry={reload} />

      {data && (
        <>
          <AeroBannerHeader className="mb-8 p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--text-muted)' }}>
              {data.subject.semesterName} · Subject
            </p>
            <h1 className="font-display mt-2 text-3xl font-semibold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
              {data.subject.name}
            </h1>
            <p className="mt-2 text-sm tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              {data.sections.length} {data.sections.length === 1 ? 'section' : 'sections'} available
            </p>
          </AeroBannerHeader>

          {data.sections.length === 0 ? (
            <Empty
              title="No sections yet"
              actionLabel={`Back to ${data.subject.semesterName}`}
              actionTo={`/semesters/${data.subject.semesterId}`}
            >
              No sections have been created for {data.subject.name} yet.
            </Empty>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.sections.map((s, idx) => {
                const tint = getCardTint(idx + 1);
                return (
                  <TiltCard key={s.id} maxTilt={3.5}>
                    <Link
                      to={`/sections/${s.id}`}
                      className="aero-card aero-card-interactive aero-sheen group flex h-full flex-col justify-between rounded-[1.5rem] p-6"
                      style={{ background: tint.bg }}
                    >
                      <div className="relative z-10 flex items-start justify-between gap-3">
                        <AeroOrbIcon
                          size="md"
                          background={tint.iconBg}
                          className="transition-transform duration-200 group-hover:scale-105"
                        >
                          <Layers className="h-5 w-5" />
                        </AeroOrbIcon>
                        <ArrowRight
                          className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                          style={{ color: 'var(--text-muted)' }}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="relative z-10 mt-6">
                        <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {s.name}
                        </h2>
                        <p className="mt-1 text-sm tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {s.resourceCount} {s.resourceCount === 1 ? 'resource' : 'resources'}
                        </p>
                      </div>
                    </Link>
                  </TiltCard>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
