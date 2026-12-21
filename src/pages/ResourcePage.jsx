import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpen, FileText, Lock } from 'lucide-react';
import { getResource } from '../api/academic.js';
import { listBookmarks, removeBookmark, saveBookmark } from '../api/student.js';
import { useAuth } from '../auth/useAuth.js';
import { useAsync } from '../hooks/useAsync.js';
import { ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import { Breadcrumbs } from '../components/AeroMotion.jsx';
import { CopyButton, DownloadButton, LiquidBookmarkButton } from '../components/AeroControls.jsx';
import { formatDate, formatFileSize } from '../components/format.js';
import { useToast } from '../components/ToastProvider.jsx';
import { AeroBannerHeader, AeroOrbIcon } from '../components/AeroVisuals.jsx';

export default function ResourcePage() {
  const { id } = useParams();
  const { isSignedIn } = useAuth();
  const toast = useToast();
  const { data: resource, error, loading, reload } = useAsync(() => getResource(id), [id]);
  const [actionError, setActionError] = useState(null);
  const [isBookmarked, setIsBookmarked] = useState(false);

  // Sync bookmark state when signed in so the LiquidBookmarkButton reflects real saved state.
  useEffect(() => {
    if (!isSignedIn || !resource?.id) {
      setIsBookmarked(false);
      return undefined;
    }
    let cancelled = false;
    listBookmarks({ limit: 100 })
      .then((res) => {
        if (!cancelled) {
          setIsBookmarked(Boolean(res?.bookmarks?.some((b) => b.id === resource.id)));
        }
      })
      .catch(() => {
        // Non-fatal: toggle still works idempotently.
      });
    return () => {
      cancelled = true;
    };
  }, [isSignedIn, resource?.id]);

  async function handleBookmarkToggle(nextSaved) {
    setActionError(null);
    try {
      if (nextSaved) {
        await saveBookmark(resource.id);
        setIsBookmarked(true);
        toast.success('Saved to bookmarks.');
      } else {
        await removeBookmark(resource.id);
        setIsBookmarked(false);
        toast.info('Removed from bookmarks.');
      }
    } catch (err) {
      setActionError(err);
      toast.error(err.message || 'Could not update bookmark.');
      throw err; // trigger LiquidBookmarkButton rollback
    }
  }

  const shareUrl = typeof window !== 'undefined' ? window.location.href : `/resources/${id}`;

  const crumbs = resource
    ? [
        { label: 'Semesters', to: '/' },
        { label: resource.semester.name, to: `/semesters/${resource.semester.id}` },
        { label: resource.subject.name, to: `/subjects/${resource.subject.id}` },
        { label: resource.section.name, to: `/sections/${resource.section.id}` },
        { label: resource.title },
      ]
    : [{ label: 'Semesters', to: '/' }];

  return (
    <section>
      <Breadcrumbs items={crumbs} />

      {loading && <Loading variant="detail" label="Loading resource…" />}
      <ErrorMessage error={error} onRetry={reload} />

      {resource && (
        <AeroBannerHeader as="article" className="p-6 sm:p-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1">
              <div className="mb-4 flex items-center gap-3.5">
                <AeroOrbIcon size="lg" background="var(--pdf-orb)">
                  <FileText className="h-5 w-5" />
                </AeroOrbIcon>
                <p className="text-xs font-medium tabular-nums sm:text-sm" style={{ color: 'var(--text-muted)' }}>
                  PDF Document · {formatFileSize(resource.fileSize)}
                  {resource.updatedAt ? ` · Updated ${formatDate(resource.updatedAt)}` : ''}
                </p>
              </div>

              <h1
                className="font-display text-3xl font-semibold leading-tight sm:text-4xl"
                style={{ color: 'var(--text-primary)' }}
              >
                {resource.title}
              </h1>

              {resource.description && (
                <p className="mt-4 max-w-2xl text-[15px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {resource.description}
                </p>
              )}

              <dl className="mt-6 grid max-w-xl grid-cols-2 gap-4 border-t border-[var(--border-subtle)] pt-5 sm:grid-cols-3">
                <div>
                  <dt className="text-xs" style={{ color: 'var(--text-subtle)' }}>Semester</dt>
                  <dd className="mt-0.5 text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                    <Link to={`/semesters/${resource.semester.id}`} className="hover:underline">
                      {resource.semester.name}
                    </Link>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs" style={{ color: 'var(--text-subtle)' }}>Subject</dt>
                  <dd className="mt-0.5 text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                    <Link to={`/subjects/${resource.subject.id}`} className="hover:underline">
                      {resource.subject.name}
                    </Link>
                  </dd>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-xs" style={{ color: 'var(--text-subtle)' }}>Section</dt>
                  <dd className="mt-0.5 text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                    <Link to={`/sections/${resource.section.id}`} className="hover:underline">
                      {resource.section.name}
                    </Link>
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row sm:flex-wrap lg:w-64 lg:flex-col">
              {isSignedIn ? (
                <>
                  <Link
                    to={`/resources/${resource.id}/read`}
                    className="aero-btn-primary rounded-full px-5 py-3 text-sm"
                  >
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                    Read PDF
                  </Link>
                  <DownloadButton
                    resourceId={resource.id}
                    label="Download PDF"
                    className="w-full py-2.5"
                    onSuccess={() => toast.success('Download complete.')}
                    onError={(err) => {
                      setActionError(err);
                      toast.error(err.message || 'Download failed.');
                    }}
                  />
                  <LiquidBookmarkButton
                    saved={isBookmarked}
                    onToggle={handleBookmarkToggle}
                    labelSaved="Bookmarked"
                    labelIdle="Save bookmark"
                    className="w-full py-2.5"
                  />
                </>
              ) : (
                <div
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-glass-soft)] p-4"
                >
                  <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    <Lock className="h-4 w-4" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                    Sign in to access
                  </p>
                  <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Reading and downloading PDFs requires a student account.
                  </p>
                  <Link
                    to="/login"
                    state={{ from: `/resources/${resource.id}` }}
                    className="aero-btn-primary mt-3.5 w-full rounded-full px-4 py-2 text-sm"
                  >
                    Sign in
                  </Link>
                </div>
              )}

              <CopyButton
                text={shareUrl}
                label="Copy link"
                className="w-full py-2.5"
                onCopyError={() => toast.error('Could not copy link.')}
              />
            </div>
          </div>

          <ErrorMessage error={actionError} />
        </AeroBannerHeader>
      )}
    </section>
  );
}
