import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { FileText, ArrowUpRight } from 'lucide-react';
import { formatDate, formatFileSize } from './format.js';
import { DownloadButton, CopyButton, LiquidBookmarkButton } from './AeroControls.jsx';
import { SmartTooltip } from './AeroMotion.jsx';
import { AeroOrbIcon } from './AeroVisuals.jsx';
import { useAuth } from '../auth/useAuth.js';
import { useToast } from './ToastProvider.jsx';

// Layered glossy Frutiger Aero resource card used by SectionPage, SearchPage, and BookmarksPage.
// Preserves #31 (hover metadata preview), #19 (download progress morph), #14 (copy link morph), #10/#35 (bookmark).
export default function ResourceCard({
  resource,
  layout = 'list',
  showContext = true,
  bookmarked,
  onToggleBookmark,
  extraMeta,
}) {
  const { isSignedIn } = useAuth();
  const toast = useToast();
  const reduced = useReducedMotion();
  const [previewOpen, setPreviewOpen] = useState(false);
  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/resources/${resource.id}` : `/resources/${resource.id}`;

  const metaParts = [
    'PDF',
    formatFileSize(resource.fileSize),
    showContext && resource.subject?.name,
    showContext && resource.semester?.name,
    extraMeta,
  ].filter(Boolean);

  if (layout === 'grid') {
    return (
      <article
        onMouseEnter={() => setPreviewOpen(true)}
        onMouseLeave={() => setPreviewOpen(false)}
        className="aero-resource-card aero-sheen flex h-full flex-col justify-between rounded-[1.5rem] p-5"
      >
        <div className="relative z-10">
          <div className="mb-4 flex items-start justify-between gap-3">
            <AeroOrbIcon size="md" background="var(--pdf-orb)">
              <FileText className="h-[18px] w-[18px]" />
            </AeroOrbIcon>
            <div className="flex items-center gap-1.5">
              {typeof bookmarked === 'boolean' && onToggleBookmark && (
                <SmartTooltip content={bookmarked ? 'Remove bookmark' : 'Save bookmark'}>
                  <LiquidBookmarkButton
                    compact
                    saved={bookmarked}
                    onToggle={onToggleBookmark}
                    labelSaved="Bookmarked"
                    labelIdle="Save bookmark"
                  />
                </SmartTooltip>
              )}
              <SmartTooltip content="Copy link">
                <CopyButton
                  iconOnly
                  text={shareUrl}
                  label="Copy resource link"
                  onCopyError={() => toast.error('Could not copy link.')}
                />
              </SmartTooltip>
            </div>
          </div>

          <Link
            to={`/resources/${resource.id}`}
            className="group inline-flex items-start gap-1 text-[15px] font-semibold leading-snug"
            style={{ color: 'var(--text-primary)' }}
          >
            <span className="line-clamp-2 group-hover:underline">{resource.title}</span>
          </Link>

          <p className="mt-1.5 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {metaParts.join(' · ')}
          </p>

          {resource.description && (
            <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {resource.description}
            </p>
          )}
        </div>

        <div className="relative z-10 mt-5 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
          <Link
            to={`/resources/${resource.id}`}
            className="inline-flex items-center gap-1 text-xs font-semibold transition-colors hover:underline"
            style={{ color: 'var(--accent-text)' }}
          >
            Open details
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          {isSignedIn && (
            <DownloadButton
              compact
              resourceId={resource.id}
              label={`Download ${resource.title}`}
              onSuccess={() => toast.success(`Downloaded "${resource.title}".`)}
              onError={(err) => toast.error(err.message || 'Download failed.')}
            />
          )}
        </div>
      </article>
    );
  }

  return (
    <article
      onMouseEnter={() => setPreviewOpen(true)}
      onMouseLeave={() => setPreviewOpen(false)}
      className="aero-resource-card aero-sheen flex flex-col gap-3 rounded-[1.35rem] p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <Link to={`/resources/${resource.id}`} className="relative z-10 flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
        <AeroOrbIcon size="md" background="var(--pdf-orb)">
          <FileText className="h-[18px] w-[18px]" />
        </AeroOrbIcon>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
            {resource.title}
          </h3>
          <p className="mt-0.5 truncate text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {metaParts.join(' · ')}
          </p>
        </div>
      </Link>

      <div className="relative z-10 flex shrink-0 items-center justify-end gap-1.5">
        {typeof bookmarked === 'boolean' && onToggleBookmark && (
          <SmartTooltip content={bookmarked ? 'Remove bookmark' : 'Save bookmark'}>
            <LiquidBookmarkButton
              compact
              saved={bookmarked}
              onToggle={onToggleBookmark}
              labelSaved="Bookmarked"
              labelIdle="Save bookmark"
            />
          </SmartTooltip>
        )}
        <SmartTooltip content="Copy link">
          <CopyButton
            iconOnly
            text={shareUrl}
            label="Copy resource link"
            onCopyError={() => toast.error('Could not copy link.')}
          />
        </SmartTooltip>
        {isSignedIn && (
          <SmartTooltip content="Download PDF">
            <DownloadButton
              compact
              resourceId={resource.id}
              label={`Download ${resource.title}`}
              onSuccess={() => toast.success(`Downloaded "${resource.title}".`)}
              onError={(err) => toast.error(err.message || 'Download failed.')}
            />
          </SmartTooltip>
        )}
      </div>

      {/* Micro-interaction #31: Smart hover preview on desktop fine-pointer devices */}
      <AnimatePresence>
        {previewOpen && resource.description && (
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute left-14 top-[calc(100%+6px)] z-30 hidden w-80 max-w-[85vw] rounded-2xl border border-[var(--border-aqua)] bg-[var(--surface-elevated)] p-3.5 shadow-xl lg:block"
          >
            <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              {resource.title}
            </p>
            <p className="mt-1 line-clamp-3 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {resource.description}
            </p>
            <p className="mt-2 text-[11px] tabular-nums" style={{ color: 'var(--text-subtle)' }}>
              {resource.section?.name}
              {resource.updatedAt ? ` · Updated ${formatDate(resource.updatedAt)}` : ''}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}
