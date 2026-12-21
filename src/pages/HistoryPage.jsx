import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Clock, Download, FileText } from 'lucide-react';
import { listDownloads, listViews } from '../api/student.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import { SlidingTabs } from '../components/AeroControls.jsx';
import { formatDuration, formatFileSize, formatRelativeDate } from '../components/format.js';
import { AeroBannerHeader, AeroOrbIcon } from '../components/AeroVisuals.jsx';

export default function HistoryPage() {
  const [tab, setTab] = useState('views');
  const reduced = useReducedMotion();
  const views = useAsync(() => listViews({ limit: 20 }), []);
  const downloads = useAsync(() => listDownloads({ limit: 20 }), []);

  const tabs = [
    {
      value: 'views',
      label: 'Recently viewed',
      icon: <Clock className="h-3.5 w-3.5" aria-hidden="true" />,
      count: views.data?.pagination?.total ?? views.data?.views?.length,
    },
    {
      value: 'downloads',
      label: 'Downloads',
      icon: <Download className="h-3.5 w-3.5" aria-hidden="true" />,
      count: downloads.data?.pagination?.total ?? downloads.data?.downloads?.length,
    },
  ];

  return (
    <section className="space-y-6">
      <AeroBannerHeader className="p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-3xl font-semibold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
              History
            </h1>
            <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
              Your 20 most recently viewed and downloaded study resources.
            </p>
          </div>
          <SlidingTabs
            layoutId="history-tabs"
            label="History sections"
            options={tabs}
            value={tab}
            onChange={setTab}
          />
        </div>
      </AeroBannerHeader>

      <AnimatePresence mode="wait">
        {tab === 'views' ? (
          <motion.div
            key="views"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {views.loading && <Loading variant="list" count={4} label="Loading recently viewed…" />}
            <ErrorMessage error={views.error} onRetry={views.reload} />
            {!views.loading && views.data?.views.length === 0 && (
              <Empty title="Nothing viewed yet" actionLabel="Explore semesters" actionTo="/">
                Resources you open in the PDF reader will appear here with your reading time.
              </Empty>
            )}
            {views.data?.views.length > 0 && (
              <ul className="space-y-3">
                {views.data.views.map((v) => (
                  <li key={`${v.id}-${v.viewedAt}`}>
                    <Link
                      to={`/resources/${v.id}`}
                      className="aero-resource-card aero-sheen flex items-center justify-between gap-4 rounded-2xl p-4"
                    >
                      <div className="relative z-10 flex min-w-0 items-center gap-3.5">
                        <AeroOrbIcon size="sm" background="var(--pdf-orb)">
                          <FileText className="h-4 w-4" />
                        </AeroOrbIcon>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold sm:text-[15px]" style={{ color: 'var(--text-primary)' }}>
                            {v.title}
                          </p>
                          <p className="mt-0.5 truncate text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                            {v.subject?.name} · {v.semester?.name}
                            {v.viewedAt ? ` · ${formatRelativeDate(v.viewedAt)}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-semibold tabular-nums" style={{ color: 'var(--accent-text)' }}>
                        {formatDuration(v.durationSeconds)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="downloads"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {downloads.loading && <Loading variant="list" count={4} label="Loading downloads…" />}
            <ErrorMessage error={downloads.error} onRetry={downloads.reload} />
            {!downloads.loading && downloads.data?.downloads.length === 0 && (
              <Empty title="No downloads yet" actionLabel="Search resources" actionTo="/search">
                PDFs you download will be listed here so you can find them again quickly.
              </Empty>
            )}
            {downloads.data?.downloads.length > 0 && (
              <ul className="space-y-3">
                {downloads.data.downloads.map((d) => (
                  <li key={`${d.id}-${d.downloadedAt}`}>
                    <Link
                      to={`/resources/${d.id}`}
                      className="aero-resource-card aero-sheen flex items-center justify-between gap-4 rounded-2xl p-4"
                    >
                      <div className="relative z-10 flex min-w-0 items-center gap-3.5">
                        <AeroOrbIcon size="sm" background="var(--accent-gradient)">
                          <Download className="h-4 w-4" />
                        </AeroOrbIcon>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold sm:text-[15px]" style={{ color: 'var(--text-primary)' }}>
                            {d.title}
                          </p>
                          <p className="mt-0.5 truncate text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                            {formatFileSize(d.fileSize)} · {d.subject?.name} · {d.semester?.name}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs tabular-nums" style={{ color: 'var(--text-subtle)' }}>
                        {formatRelativeDate(d.downloadedAt)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
