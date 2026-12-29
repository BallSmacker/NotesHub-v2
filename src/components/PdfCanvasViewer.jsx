import { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Loading } from './StatusMessage.jsx';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.25;
const PAGE_HORIZONTAL_PADDING = 16;

// In-app PDF.js canvas viewer that renders pages identically on mobile (including Android Chrome)
// and desktop without relying on the browser's native PDF plugin or iframe blob handling.
// Callers should pass key={url} so viewer state resets cleanly when switching documents.
export default function PdfCanvasViewer({ url, title = 'PDF document', onError, onReady }) {
  const scrollerRef = useRef(null);
  const pageRefs = useRef(new Map());

  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [defaultAspect, setDefaultAspect] = useState(1.414); // A4 fallback (h / w)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [zoom, setZoom] = useState(1);
  const [containerWidth, setContainerWidth] = useState(0);
  const [parsing, setParsing] = useState(Boolean(url));
  const [loadError, setLoadError] = useState(null);

  // Measure available width so pages always fit neatly inside narrow mobile viewports and wide desktops.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;
    const measure = () => {
      const next = Math.max(0, Math.floor(el.clientWidth - PAGE_HORIZONTAL_PADDING * 2));
      setContainerWidth((prev) => (Math.abs(prev - next) >= 2 ? next : prev));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Load the PDF binary from the authenticated blob object URL via PDF.js.
  useEffect(() => {
    if (!url) return undefined;
    let cancelled = false;
    let loadedDoc = null;
    const loadingTask = pdfjsLib.getDocument({ url });

    loadingTask.promise
      .then(async (doc) => {
        if (cancelled) {
          doc.destroy().catch(() => {});
          return;
        }
        loadedDoc = doc;
        let aspect = 1.414;
        try {
          const first = await doc.getPage(1);
          const vp = first.getViewport({ scale: 1 });
          if (vp.width > 0 && vp.height > 0) aspect = vp.height / vp.width;
        } catch {
          // Keep A4 fallback aspect ratio if page 1 metadata cannot be inspected early.
        }
        if (cancelled) {
          doc.destroy().catch(() => {});
          return;
        }
        setDefaultAspect(aspect);
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setParsing(false);
        onReady?.({ numPages: doc.numPages });
      })
      .catch((err) => {
        if (cancelled) return;
        const friendly = new Error(
          err?.name === 'InvalidPDFException'
            ? 'This file could not be read as a valid PDF.'
            : err?.message || 'Unable to render this PDF document.',
        );
        setLoadError(friendly);
        setParsing(false);
        onError?.(friendly);
      });

    return () => {
      cancelled = true;
      loadingTask.destroy().catch(() => {});
      if (loadedDoc) loadedDoc.destroy().catch(() => {});
    };
  }, [url, onError, onReady]);

  // Track which page is most visible as the user scrolls vertically.
  useEffect(() => {
    if (!pdfDoc || numPages <= 0) return undefined;
    const root = scrollerRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return undefined;

    const ratios = new Map();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const num = Number(entry.target.getAttribute('data-page'));
          if (num) ratios.set(num, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
        let bestPage = 0;
        let bestRatio = 0;
        for (const [pageNum, ratio] of ratios.entries()) {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestPage = pageNum;
          }
        }
        if (bestPage > 0) {
          setCurrentPage(bestPage);
          setPageInput(String(bestPage));
        }
      },
      { root, threshold: [0, 0.25, 0.5, 0.75, 1] },
    );

    for (let i = 1; i <= numPages; i += 1) {
      const node = pageRefs.current.get(i);
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, [pdfDoc, numPages]);

  const registerPageRef = useCallback((pageNumber, node) => {
    if (node) pageRefs.current.set(pageNumber, node);
    else pageRefs.current.delete(pageNumber);
  }, []);

  const goToPage = useCallback(
    (target) => {
      const clamped = Math.max(1, Math.min(numPages || 1, Math.round(target)));
      setCurrentPage(clamped);
      setPageInput(String(clamped));
      const node = pageRefs.current.get(clamped);
      if (node) {
        node.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [numPages],
  );

  const handlePageSubmit = (e) => {
    e.preventDefault();
    const parsed = Number.parseInt(pageInput, 10);
    if (Number.isFinite(parsed)) goToPage(parsed);
    else setPageInput(String(currentPage));
  };

  const baseDisplayWidth = containerWidth > 0 ? Math.min(containerWidth, 920) : 340;
  const pageDisplayWidth = Math.max(200, Math.round(baseDisplayWidth * zoom));
  const zoomPercent = Math.round(zoom * 100);

  return (
    <div
      role="region"
      aria-label={`${title} viewer`}
      className="aero-glass flex flex-col overflow-hidden rounded-3xl"
    >
      {/* Compact viewer controls (page navigation + zoom) */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 sm:px-4"
        style={{
          borderColor: 'var(--border-subtle)',
          background: 'var(--surface-glass-soft)',
        }}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!numPages || currentPage <= 1}
            onClick={() => goToPage(currentPage - 1)}
            aria-label="Previous page"
            className="aero-btn-secondary h-8 w-8 rounded-full !p-0"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <form onSubmit={handlePageSubmit} className="flex items-center gap-1.5 text-xs sm:text-sm">
            <label htmlFor="pdf-page-input" className="sr-only">
              Page number
            </label>
            <input
              id="pdf-page-input"
              type="text"
              inputMode="numeric"
              disabled={!numPages}
              value={numPages ? pageInput : ''}
              onChange={(e) => setPageInput(e.target.value.replace(/[^\d]/g, ''))}
              onBlur={() => {
                const parsed = Number.parseInt(pageInput, 10);
                if (Number.isFinite(parsed) && parsed !== currentPage) goToPage(parsed);
                else setPageInput(String(currentPage));
              }}
              aria-label="Current page"
              className="aero-input w-12 rounded-lg px-2 py-1 text-center text-xs font-semibold tabular-nums"
            />
            <span className="whitespace-nowrap tabular-nums" style={{ color: 'var(--text-muted)' }}>
              / {numPages || '–'}
            </span>
          </form>

          <button
            type="button"
            disabled={!numPages || currentPage >= numPages}
            onClick={() => goToPage(currentPage + 1)}
            aria-label="Next page"
            className="aero-btn-secondary h-8 w-8 rounded-full !p-0"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!numPages || zoom <= MIN_ZOOM}
            onClick={() => setZoom((z) => Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))))}
            aria-label="Zoom out"
            className="aero-btn-secondary h-8 w-8 rounded-full !p-0"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span
            className="min-w-[3.2rem] text-center text-xs font-semibold tabular-nums"
            style={{ color: 'var(--text-secondary)' }}
          >
            {zoomPercent}%
          </span>
          <button
            type="button"
            disabled={!numPages || zoom >= MAX_ZOOM}
            onClick={() => setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))))}
            aria-label="Zoom in"
            className="aero-btn-secondary h-8 w-8 rounded-full !p-0"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          {zoom !== 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="Fit to width"
              className="aero-btn-secondary h-8 rounded-full px-2.5 text-xs"
            >
              <Maximize className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Fit</span>
            </button>
          )}
        </div>
      </div>

      {/* Scrollable canvas stage */}
      <div
        ref={scrollerRef}
        className="relative h-[calc(100vh-235px)] min-h-[480px] w-full overflow-auto px-4 py-4"
        style={{ background: 'var(--surface-glass-soft)' }}
      >
        {parsing && !loadError && (
          <div className="flex min-h-[380px] items-center justify-center">
            <Loading variant="inline" label="Preparing PDF pages…" />
          </div>
        )}

        {loadError && (
          <div className="flex min-h-[260px] items-center justify-center px-4 text-center">
            <p className="text-sm font-medium" style={{ color: 'var(--danger)' }}>
              {loadError.message}
            </p>
          </div>
        )}

        {!parsing && !loadError && pdfDoc && (
          <div className="flex min-w-fit flex-col items-center gap-4 pb-6">
            {Array.from({ length: numPages }, (_, idx) => (
              <PdfCanvasPage
                key={idx + 1}
                pdfDoc={pdfDoc}
                pageNumber={idx + 1}
                displayWidth={pageDisplayWidth}
                defaultAspect={defaultAspect}
                scrollRootRef={scrollerRef}
                registerRef={registerPageRef}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PdfCanvasPage({ pdfDoc, pageNumber, displayWidth, defaultAspect, scrollRootRef, registerRef }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const [shouldRender, setShouldRender] = useState(
    () => pageNumber <= 2 || typeof IntersectionObserver === 'undefined',
  );
  const [renderedWidth, setRenderedWidth] = useState(0);
  const [aspect, setAspect] = useState(defaultAspect);
  const [pageError, setPageError] = useState(null);

  useEffect(() => {
    registerRef(pageNumber, wrapperRef.current);
    return () => registerRef(pageNumber, null);
  }, [pageNumber, registerRef]);

  // Lazily render pages near the viewport so multi-page PDFs stay fast and light on mobile memory.
  useEffect(() => {
    if (shouldRender) return undefined;
    const node = wrapperRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldRender(true);
          io.disconnect();
        }
      },
      { root: scrollRootRef.current, rootMargin: '600px 0px' },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [shouldRender, scrollRootRef]);

  useEffect(() => {
    if (!shouldRender || !pdfDoc) return undefined;
    let cancelled = false;
    let renderTask = null;

    pdfDoc
      .getPage(pageNumber)
      .then((page) => {
        if (cancelled) return;
        const baseViewport = page.getViewport({ scale: 1 });
        if (baseViewport.width <= 0 || baseViewport.height <= 0) return;

        const nextAspect = baseViewport.height / baseViewport.width;
        setAspect(nextAspect);

        const cssScale = displayWidth / baseViewport.width;
        const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
        const viewport = page.getViewport({ scale: cssScale * dpr });

        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(displayWidth)}px`;
        canvas.style.height = `${Math.floor(displayWidth * nextAspect)}px`;

        renderTask = page.render({
          canvas,
          canvasContext: context,
          viewport,
        });
        return renderTask.promise;
      })
      .then(() => {
        if (!cancelled) {
          setPageError(null);
          setRenderedWidth(displayWidth);
        }
      })
      .catch((err) => {
        if (cancelled || err?.name === 'RenderingCancelledException') return;
        setPageError('Could not render this page.');
      });

    return () => {
      cancelled = true;
      if (renderTask) renderTask.cancel();
    };
  }, [shouldRender, pdfDoc, pageNumber, displayWidth]);

  const rendered = renderedWidth > 0;
  const isBusy = shouldRender && renderedWidth !== displayWidth && !pageError;
  const estimatedHeight = Math.round(displayWidth * aspect);

  return (
    <div
      ref={wrapperRef}
      data-page={pageNumber}
      aria-label={`Page ${pageNumber}`}
      className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white shadow-md ring-1 ring-black/10"
      style={{ width: `${displayWidth}px`, minHeight: `${estimatedHeight}px` }}
    >
      <canvas
        ref={canvasRef}
        className={`block transition-opacity duration-200 ${rendered ? 'opacity-100' : 'opacity-0'}`}
      />

      {!rendered && !pageError && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white text-slate-500"
          aria-hidden="true"
        >
          <Loader2 className={`h-5 w-5 ${isBusy ? 'animate-spin' : 'opacity-40'}`} />
          <span className="text-xs font-medium tabular-nums">Page {pageNumber}</span>
        </div>
      )}

      {pageError && (
        <div className="absolute inset-0 flex items-center justify-center bg-white px-4 text-center text-xs font-medium text-rose-600">
          {pageError}
        </div>
      )}

      <span className="sr-only">End of page {pageNumber}</span>
    </div>
  );
}
