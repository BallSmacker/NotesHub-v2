import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, Maximize2, Minimize2 } from 'lucide-react';
import { fetchResourcePdfUrl } from '../api/files.js';
import { getResource } from '../api/academic.js';
import { startView, updateView } from '../api/student.js';
import { useAsync } from '../hooks/useAsync.js';
import { ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import { CopyButton, DownloadButton } from '../components/AeroControls.jsx';
import { SmartTooltip } from '../components/AeroMotion.jsx';
import { formatFileSize } from '../components/format.js';
import { useToast } from '../components/ToastProvider.jsx';

// Focused PDF reader inspired by panel 06 of the reference image.
// Fetches the PDF strictly via fetchResourcePdfUrl (with bearer token) and revokes the temporary object URL on cleanup.
export default function ReaderPage() {
  const { id } = useParams();
  const toast = useToast();
  const frameWrapRef = useRef(null);
  const { data: resource } = useAsync(() => getResource(id), [id]);

  const [src, setSrc] = useState(null);
  const [error, setError] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Load PDF blob URL and revoke cleanly on unmount or id change.
  useEffect(() => {
    let cancelled = false;
    let objectUrl = null;
    setError(null);
    setSrc(null);
    fetchResourcePdfUrl(id).then(
      (url) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setSrc(url);
      },
      (err) => {
        if (!cancelled) setError(err);
      },
    );
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setSrc(null);
    };
  }, [id]);

  // Real reading-time tracking using existing /me/views API (gracefully ignores errors when offline/mocked).
  useEffect(() => {
    let active = true;
    let viewId = null;
    const startedAt = Date.now();

    startView(id)
      .then((view) => {
        if (active && view?.id) viewId = view.id;
      })
      .catch(() => {
        // Non-fatal: PDF remains readable even if view tracking fails.
      });

    const sendElapsed = () => {
      if (!viewId) return;
      const seconds = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
      if (seconds > 0) updateView(viewId, seconds).catch(() => {});
    };

    const interval = setInterval(sendElapsed, 30_000);
    return () => {
      active = false;
      clearInterval(interval);
      sendElapsed();
    };
  }, [id]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement && frameWrapRef.current?.requestFullscreen) {
        await frameWrapRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be blocked by browser/iframe policies.
    }
  }

  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/resources/${id}` : `/resources/${id}`;

  return (
    <section ref={frameWrapRef} className="space-y-3">
      {/* Sleek glass PDF toolbar */}
      <header className="aero-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Link
            to={`/resources/${id}`}
            className="aero-btn-secondary h-9 shrink-0 rounded-full px-3 text-xs sm:text-sm"
            aria-label="Back to resource details"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Back</span>
          </Link>
          <span
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:flex"
            style={{ background: 'var(--pdf-badge-bg)', color: 'var(--pdf-badge-text)' }}
            aria-hidden="true"
          >
            <FileText className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-sans text-sm font-semibold sm:text-[15px]" style={{ color: 'var(--text-primary)' }}>
              {resource?.title || 'PDF Reader'}
            </h1>
            {resource && (
              <p className="truncate text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {resource.subject.name} · {formatFileSize(resource.fileSize)}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <SmartTooltip content="Copy resource link">
            <CopyButton
              iconOnly
              text={shareUrl}
              label="Copy resource link"
              onCopyError={() => toast.error('Could not copy link.')}
            />
          </SmartTooltip>
          <SmartTooltip content={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}>
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="aero-btn-secondary h-9 w-9 rounded-full !p-0"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
            </button>
          </SmartTooltip>
          <DownloadButton
            resourceId={id}
            variant="primary"
            compact
            label="Download"
            onSuccess={() => toast.success('Download complete.')}
            onError={(err) => toast.error(err.message || 'Download failed.')}
          />
        </div>
      </header>

      <ErrorMessage error={error} />

      {!src && !error && (
        <div className="aero-glass flex min-h-[72vh] items-center justify-center rounded-3xl p-8">
          <Loading variant="inline" label="Loading PDF document…" />
        </div>
      )}

      {src && (
        <div className="aero-glass overflow-hidden rounded-3xl p-1.5 sm:p-2">
          <iframe
            title={resource?.title ? `${resource.title} PDF` : 'Resource PDF'}
            src={src}
            className="h-[calc(100vh-200px)] min-h-[560px] w-full rounded-2xl border-0 bg-white"
          />
        </div>
      )}
    </section>
  );
}
