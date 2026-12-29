import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  FileText,
  Maximize2,
  Minimize2,
  Share2,
} from 'lucide-react';
import { fetchResourcePdfUrl } from '../api/files.js';
import { getResource } from '../api/academic.js';
import { useReadingTracker } from '../hooks/useTracking.js';
import { useAsync } from '../hooks/useAsync.js';
import { ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import { CopyButton } from '../components/AeroControls.jsx';
import PdfCanvasViewer from '../components/PdfCanvasViewer.jsx';
import { SmartTooltip } from '../components/AeroMotion.jsx';
import { formatFileSize, toPdfFilename } from '../components/format.js';
import { useToast } from '../components/ToastProvider.jsx';

function friendlyPdfError(err) {
  if (!err) return null;
  if (err.status === 401) {
    return {
      ...err,
      message: 'Your session expired. Please sign in again to view this PDF.',
    };
  }
  if (err.status === 404) {
    return {
      ...err,
      message: 'This PDF could not be found. It may have been deleted or replaced.',
    };
  }
  if (err.status === 403) {
    return {
      ...err,
      message: 'You do not have permission to view this PDF.',
    };
  }
  return err;
}

// Focused in-app PDF reader using PDF.js canvas rendering instead of native browser/iframe PDF plugins.
// Fetches the PDF strictly via fetchResourcePdfUrl (with bearer token) and revokes the object URL on cleanup.
export default function ReaderPage() {
  const { id } = useParams();
  const toast = useToast();
  const frameWrapRef = useRef(null);
  const { data: resource } = useAsync(() => getResource(id), [id]);

  const [reloadCount, setReloadCount] = useState(0);
  const [pdfState, setPdfState] = useState({ key: '', url: null, error: null });
  const [isFullscreen, setIsFullscreen] = useState(false);

  const requestKey = `${id}:${reloadCount}`;
  const isCurrent = pdfState.key === requestKey;
  const src = isCurrent ? pdfState.url : null;
  const error = isCurrent ? pdfState.error : null;

  const displayTitle = resource?.title || 'PDF Reader';
  const suggestedFilename = toPdfFilename(resource?.title, 'notes-document.pdf');
  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/resources/${id}` : `/resources/${id}`;
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  // Use the real resource title in the browser tab / share sheet while viewing.
  useEffect(() => {
    const previous = document.title;
    document.title = resource?.title ? `${resource.title} — NotesHub` : 'PDF Reader — NotesHub';
    return () => {
      document.title = previous;
    };
  }, [resource?.title]);

  // Load PDF blob URL via the authenticated API client and revoke cleanly on unmount or id change.
  useEffect(() => {
    let cancelled = false;
    let objectUrl = null;
    const activeKey = `${id}:${reloadCount}`;

    fetchResourcePdfUrl(id).then(
      (url) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setPdfState({ key: activeKey, url, error: null });
      },
      (err) => {
        if (!cancelled) {
          setPdfState({ key: activeKey, url: null, error: friendlyPdfError(err) });
        }
      },
    );

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, reloadCount]);

  // Reading time: only counts time with the tab visible, saved every 30s, on leaving, and (via a keepalive
  // request) when the tab is closed outright. See src/hooks/useTracking.js.
  useReadingTracker(id);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleViewerError = useCallback(
    (err) => {
      setPdfState((prev) => (prev.key === requestKey ? { ...prev, error: friendlyPdfError(err) } : prev));
    },
    [requestKey],
  );

  function handleSavePdf() {
    if (!src) return;
    const link = document.createElement('a');
    link.href = src;
    link.download = suggestedFilename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    toast.success(`Saved "${suggestedFilename}".`);
  }

  async function handleShare() {
    try {
      await navigator.share({
        title: displayTitle,
        text: displayTitle,
        url: shareUrl,
      });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        toast.error('Could not share link.');
      }
    }
  }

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

  return (
    <section ref={frameWrapRef} className="space-y-3">
      {/* Sleek glass PDF toolbar */}
      <header className="aero-glass flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-3 py-2.5 sm:px-5 sm:py-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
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
              {displayTitle}
            </h1>
            {resource && (
              <p className="truncate text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {resource.subject.name} · {formatFileSize(resource.fileSize)}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {canNativeShare ? (
            <SmartTooltip content="Share resource">
              <button
                type="button"
                onClick={handleShare}
                aria-label={`Share ${displayTitle}`}
                className="aero-btn-secondary h-9 w-9 rounded-full !p-0"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </SmartTooltip>
          ) : (
            <SmartTooltip content="Copy resource link">
              <CopyButton
                iconOnly
                text={shareUrl}
                label="Copy resource link"
                onCopyError={() => toast.error('Could not copy link.')}
              />
            </SmartTooltip>
          )}
          <SmartTooltip content={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}>
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="aero-btn-secondary hidden h-9 w-9 rounded-full !p-0 sm:inline-flex"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
            </button>
          </SmartTooltip>
          <button
            type="button"
            disabled={!src}
            onClick={handleSavePdf}
            aria-label={`Download ${suggestedFilename}`}
            className="aero-btn-primary h-9 rounded-full px-3.5 text-xs sm:px-4 sm:text-sm"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Save</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="space-y-3">
          <ErrorMessage
            error={error}
            onRetry={error.status === 401 ? undefined : () => setReloadCount((c) => c + 1)}
          />
          {error.status === 401 && (
            <div className="flex justify-center">
              <Link
                to="/login"
                state={{ from: `/resources/${id}/read` }}
                className="aero-btn-primary rounded-full px-5 py-2 text-sm"
              >
                Sign in again
              </Link>
            </div>
          )}
        </div>
      )}

      {!src && !error && (
        <div className="aero-glass flex min-h-[68vh] items-center justify-center rounded-3xl p-8">
          <Loading variant="inline" label="Loading PDF document…" />
        </div>
      )}

      {src && !error && (
        <PdfCanvasViewer
          key={src}
          url={src}
          title={displayTitle}
          onError={handleViewerError}
        />
      )}
    </section>
  );
}
