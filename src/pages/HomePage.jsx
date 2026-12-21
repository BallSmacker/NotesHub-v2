import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Bookmark, Clock, Folder, Search } from 'lucide-react';
import { listSemesters } from '../api/academic.js';
import { listBookmarks, listViews } from '../api/student.js';
import { useAuth } from '../auth/useAuth.js';
import { useAsync } from '../hooks/useAsync.js';
import { useTheme } from '../components/ThemeProvider.jsx';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import { MagneticButton, RippleButton, SlidingTabs } from '../components/AeroControls.jsx';
import { CountUpNumber, ScrollReveal, TiltCard } from '../components/AeroMotion.jsx';
import { AeroHeroScene, AeroOrbIcon } from '../components/AeroVisuals.jsx';
import { formatDuration, getCardTint } from '../components/format.js';

const SORT_OPTIONS = [
  { value: 'order', label: 'Semester order' },
  { value: 'name', label: 'A–Z' },
  { value: 'subjects', label: 'Most subjects' },
];

export default function HomePage() {
  const { isSignedIn, isAdmin } = useAuth();
  const { isDark } = useTheme();
  const navigate = useNavigate();
  const { data: semesters, error, loading, reload } = useAsync(listSemesters, []);
  const recentViews = useAsync(
    () => (isSignedIn ? listViews({ limit: 3 }) : Promise.resolve(null)),
    [isSignedIn],
  );
  const recentBookmarks = useAsync(
    () => (isSignedIn ? listBookmarks({ limit: 3 }) : Promise.resolve(null)),
    [isSignedIn],
  );

  const [heroQuery, setHeroQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState('order');

  const totalSubjects = useMemo(
    () => (semesters ? semesters.reduce((sum, s) => sum + Number(s.subjectCount || 0), 0) : 0),
    [semesters],
  );

  const filteredSemesters = useMemo(() => {
    if (!semesters) return [];
    const term = filter.trim().toLowerCase();
    const list = term ? semesters.filter((s) => s.name.toLowerCase().includes(term)) : [...semesters];
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === 'subjects') list.sort((a, b) => (b.subjectCount || 0) - (a.subjectCount || 0));
    else list.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name));
    return list;
  }, [semesters, filter, sort]);

  const scrollToSemesters = () => {
    document.getElementById('semesters')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleHeroSearch = (event) => {
    event.preventDefault();
    const trimmed = heroQuery.trim();
    if (!trimmed) {
      navigate('/search');
      return;
    }
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const previewSemesters = semesters?.slice(0, 4) ?? [];
  const hasViews = recentViews.data?.views?.length > 0;
  const hasBookmarks = recentBookmarks.data?.bookmarks?.length > 0;

  return (
    <div className="space-y-12 sm:space-y-16">
      {/* Atmospheric Frutiger Aero Panoramic Hero */}
      <AeroHeroScene className="p-6 sm:p-10 lg:p-12">
        <div className="relative grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left headline, search bar & actions */}
          <div className="lg:col-span-6">
            <p
              className="mb-3 text-xs font-semibold tracking-[0.14em] uppercase"
              style={{ color: 'var(--text-secondary)' }}
            >
              Your academic space
            </p>
            <h1
              className="font-display text-[clamp(2.45rem,4.8vw,4.2rem)] font-semibold leading-[1.03] tracking-[-0.025em]"
              style={{
                color: 'var(--text-primary)',
                textShadow: isDark ? '0 2px 18px rgba(3, 18, 36, 0.72)' : '0 1px 14px rgba(255, 255, 255, 0.8)',
              }}
            >
              {isDark ? (
                <>
                  Find your{' '}
                  <em className="font-medium italic" style={{ color: 'var(--accent)' }}>
                    next idea.
                  </em>
                </>
              ) : (
                <>
                  Notes, organized{' '}
                  <em className="font-medium italic" style={{ color: 'var(--accent)' }}>
                    for real life.
                  </em>
                </>
              )}
            </h1>
            <p
              className="mt-4 max-w-lg text-[15px] leading-relaxed sm:text-base"
              style={{
                color: 'var(--text-secondary)',
                textShadow: isDark ? '0 1px 12px rgba(3, 18, 36, 0.65)' : '0 1px 10px rgba(255, 255, 255, 0.75)',
              }}
            >
              Access lecture notes, PDFs, and study resources organized cleanly by semester, subject, and section —
              searchable and built for students.
            </p>

            {/* Integrated glossy Hero Search Bar */}
            <form
              onSubmit={handleHeroSearch}
              role="search"
              className="mt-6 flex max-w-lg items-center gap-2 rounded-full border border-[var(--border-glass)] bg-[var(--surface-input)] p-1.5 shadow-[var(--shadow-card)] backdrop-blur-md"
            >
              <Search
                className="ml-3 h-4 w-4 shrink-0"
                style={{ color: 'var(--accent-text)' }}
                aria-hidden="true"
              />
              <input
                type="search"
                value={heroQuery}
                onChange={(e) => setHeroQuery(e.target.value)}
                placeholder="Search notes, subjects, PDFs…"
                aria-label="Search study library"
                className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none"
              />
              <RippleButton type="submit" variant="primary" className="px-4 py-2 text-xs sm:text-sm">
                Search
              </RippleButton>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <MagneticButton variant="primary" onClick={scrollToSemesters} className="px-6 py-3">
                Explore notes
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </MagneticButton>
              <Link to="/search" className="aero-btn-secondary rounded-full px-6 py-3 text-sm">
                <Search className="h-4 w-4" aria-hidden="true" />
                Advanced search
              </Link>
            </div>

            {/* Real counts derived strictly from the API response (on a soft readable glass strip) */}
            <dl
              className="mt-8 grid max-w-lg grid-cols-2 gap-5 rounded-2xl border border-[var(--border-glass)] px-5 py-4 backdrop-blur-md sm:grid-cols-3"
              style={{ background: 'var(--surface-glass)' }}
            >
              <div>
                <dt className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Semesters
                </dt>
                <dd className="font-display mt-0.5 text-2xl font-semibold sm:text-[1.75rem]" style={{ color: 'var(--text-primary)' }}>
                  {loading ? '—' : <CountUpNumber value={semesters?.length ?? 0} />}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Subjects
                </dt>
                <dd className="font-display mt-0.5 text-2xl font-semibold sm:text-[1.75rem]" style={{ color: 'var(--text-primary)' }}>
                  {loading ? '—' : <CountUpNumber value={totalSubjects} />}
                </dd>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <dt className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Library access
                </dt>
                <dd className="font-display mt-0.5 text-xl font-semibold sm:text-[1.45rem]" style={{ color: 'var(--text-primary)' }}>
                  {isSignedIn ? 'Signed in' : 'Open browse'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Right floating frosted-glass workspace showcase */}
          <div className="lg:col-span-6">
            <TiltCard maxTilt={3.5}>
              <div
                className="aero-glass aero-sheen rounded-[1.85rem] p-5 sm:p-6"
                style={{ background: 'var(--surface-glass-strong)' }}
              >
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    <AeroOrbIcon size="sm" background="var(--accent-gradient)">
                      <BookOpen className="h-4 w-4" />
                    </AeroOrbIcon>
                    <span>Academic workspace</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/search')}
                    className="aero-btn-secondary rounded-full px-3 py-1.5 text-xs"
                  >
                    <Search className="h-3 w-3" aria-hidden="true" />
                    Quick search
                  </button>
                </div>

                {loading ? (
                  <div className="grid grid-cols-2 gap-3">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="aero-shimmer h-28 rounded-2xl" />
                    ))}
                  </div>
                ) : previewSemesters.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3">
                    {previewSemesters.map((s, idx) => {
                      const tint = getCardTint(idx);
                      return (
                        <Link
                          key={s.id}
                          to={`/semesters/${s.id}`}
                          className="aero-card aero-sheen group flex flex-col justify-between rounded-2xl p-4 hover:-translate-y-0.5 hover:border-[var(--border-aqua)]"
                          style={{ background: tint.bg }}
                        >
                          <AeroOrbIcon size="sm" background={tint.iconBg}>
                            <Folder className="h-4 w-4" />
                          </AeroOrbIcon>
                          <div className="relative z-10 mt-4">
                            <p className="truncate text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                              {s.name}
                            </p>
                            <p className="mt-0.5 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                              {s.subjectCount} {s.subjectCount === 1 ? 'subject' : 'subjects'}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-glass-soft)] p-6 text-center">
                    <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                      Your semester library is ready
                    </p>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      {isAdmin
                        ? 'Add your first semester, subjects, and PDF resources in Content management.'
                        : 'Semesters and study notes will appear here as soon as they are published.'}
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      {isAdmin ? (
                        <Link to="/admin/content" className="aero-btn-primary rounded-full px-4 py-2 text-xs">
                          Manage content
                        </Link>
                      ) : !isSignedIn ? (
                        <Link to="/login" className="aero-btn-secondary rounded-full px-4 py-2 text-xs">
                          Sign in to account
                        </Link>
                      ) : null}
                    </div>
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                  <span>Browse by semester · subject · section</span>
                  <button
                    type="button"
                    onClick={scrollToSemesters}
                    className="font-semibold hover:underline cursor-pointer"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    View all
                  </button>
                </div>
              </div>
            </TiltCard>
          </div>
        </div>
      </AeroHeroScene>

      {/* Signed-in personal shortcuts (only shown when real records exist) */}
      {isSignedIn && (hasViews || hasBookmarks) && (
        <ScrollReveal>
          <section aria-label="Your recent activity" className="grid gap-6 lg:grid-cols-2">
            {hasViews && (
              <div className="aero-glass rounded-3xl p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-display flex items-center gap-2.5 text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                    <AeroOrbIcon size="sm" background="var(--accent-gradient)">
                      <Clock className="h-4 w-4" />
                    </AeroOrbIcon>
                    Recently viewed
                  </h2>
                  <Link to="/history" className="text-xs font-semibold hover:underline" style={{ color: 'var(--accent-text)' }}>
                    Full history
                  </Link>
                </div>
                <ul className="space-y-2.5">
                  {recentViews.data.views.map((v) => (
                    <li key={v.id}>
                      <Link
                        to={`/resources/${v.id}`}
                        className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-[var(--surface-hover)]"
                      >
                        <span className="truncate text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                          {v.title}
                        </span>
                        <span className="shrink-0 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {formatDuration(v.durationSeconds)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {hasBookmarks && (
              <div className="aero-glass rounded-3xl p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-display flex items-center gap-2.5 text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                    <AeroOrbIcon size="sm" background="var(--nature-gradient)">
                      <Bookmark className="h-4 w-4" />
                    </AeroOrbIcon>
                    Saved bookmarks
                  </h2>
                  <Link to="/bookmarks" className="text-xs font-semibold hover:underline" style={{ color: 'var(--accent-text)' }}>
                    View all
                  </Link>
                </div>
                <ul className="space-y-2.5">
                  {recentBookmarks.data.bookmarks.map((b) => (
                    <li key={b.id}>
                      <Link
                        to={`/resources/${b.id}`}
                        className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-[var(--surface-hover)]"
                      >
                        <span className="truncate text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                          {b.title}
                        </span>
                        <span className="shrink-0 text-xs" style={{ color: 'var(--text-muted)' }}>
                          {b.subject?.name}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </ScrollReveal>
      )}

      {/* Semesters Browser Grid */}
      <ScrollReveal>
        <section id="semesters" className="scroll-mt-24">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-3xl font-semibold tracking-[-0.02em]" style={{ color: 'var(--text-primary)' }}>
                Semesters
              </h2>
              <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                Choose a semester to browse subjects, sections, and study PDFs.
              </p>
            </div>
            {semesters?.length > 1 && (
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: 'var(--text-subtle)' }}
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder="Filter semesters…"
                    aria-label="Filter semesters"
                    className="aero-input w-48 !rounded-full !py-1.5 !pl-9 !pr-3 text-sm"
                  />
                </div>
                <SlidingTabs
                  layoutId="semester-sort-tabs"
                  label="Sort semesters"
                  options={SORT_OPTIONS}
                  value={sort}
                  onChange={setSort}
                />
              </div>
            )}
          </div>

          {loading && <Loading variant="grid" count={6} label="Loading semesters…" />}
          <ErrorMessage error={error} onRetry={reload} />

          {!loading && !error && semesters?.length === 0 && (
            <Empty
              title="No semesters yet"
              actionLabel={isAdmin ? 'Open Content manager' : 'Try search'}
              actionTo={isAdmin ? '/admin/content' : '/search'}
            >
              Semesters will show up here once an administrator adds them to the library. You can also search for
              resources directly.
            </Empty>
          )}

          {!loading && !error && semesters?.length > 0 && filteredSemesters.length === 0 && (
            <Empty
              title="No matching semesters"
              actionLabel="Clear filter"
              onAction={() => setFilter('')}
            >
              No semesters match “{filter}”.
            </Empty>
          )}

          {filteredSemesters.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSemesters.map((s, idx) => {
                const tint = getCardTint(idx);
                return (
                  <TiltCard key={s.id} maxTilt={3.5}>
                    <Link
                      to={`/semesters/${s.id}`}
                      className="aero-card aero-card-interactive aero-sheen group flex h-full flex-col justify-between rounded-[1.6rem] p-6"
                      style={{ background: tint.bg }}
                    >
                      <div className="relative z-10 flex items-start justify-between gap-3">
                        <AeroOrbIcon
                          size="lg"
                          background={tint.iconBg}
                          className="transition-transform duration-200 group-hover:scale-105"
                        >
                          <Folder className="h-5 w-5" />
                        </AeroOrbIcon>
                        <ArrowRight
                          className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                          style={{ color: 'var(--text-muted)' }}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="relative z-10 mt-6">
                        <h3 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {s.name}
                        </h3>
                        <p className="mt-1 text-sm tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {s.subjectCount} {s.subjectCount === 1 ? 'subject' : 'subjects'}
                        </p>
                      </div>
                    </Link>
                  </TiltCard>
                );
              })}
            </div>
          )}
        </section>
      </ScrollReveal>
    </div>
  );
}
