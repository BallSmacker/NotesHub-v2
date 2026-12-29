// Display formatting helpers for real API values (zero fabricated data).

export function formatFileSize(bytes) {
  const n = Number(bytes || 0);
  if (n <= 0) return '0 KB';
  if (n < 1024) return `${n} B`;
  const kb = n / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds || 0)));
  if (total < 60) return `${total}s`;
  const mins = Math.floor(total / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

export function formatRelativeDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.round((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return formatDate(value);
}

// Rotating pastel/jewel glass tints matching the NotesHub reference image.
export const CARD_TINTS = [
  { bg: 'var(--tint-peach-bg)', icon: 'var(--tint-peach-icon)', iconBg: 'var(--tint-peach-icon-bg)' },
  { bg: 'var(--tint-mint-bg)', icon: 'var(--tint-mint-icon)', iconBg: 'var(--tint-mint-icon-bg)' },
  { bg: 'var(--tint-sky-bg)', icon: 'var(--tint-sky-icon)', iconBg: 'var(--tint-sky-icon-bg)' },
  { bg: 'var(--tint-lilac-bg)', icon: 'var(--tint-lilac-icon)', iconBg: 'var(--tint-lilac-icon-bg)' },
  { bg: 'var(--tint-aqua-bg)', icon: 'var(--tint-aqua-icon)', iconBg: 'var(--tint-aqua-icon-bg)' },
];

export function getCardTint(index = 0) {
  return CARD_TINTS[Math.abs(index) % CARD_TINTS.length];
}

// Builds a safe, human-readable .pdf filename from a resource title (never exposes a storage UUID).
export function toPdfFilename(title, fallback = 'document.pdf') {
  const raw = typeof title === 'string' ? title : '';
  const cleaned = raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F<>:"/\\|?*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 120);
  if (!cleaned) return fallback;
  return /\.pdf$/i.test(cleaned) ? cleaned : `${cleaned}.pdf`;
}
