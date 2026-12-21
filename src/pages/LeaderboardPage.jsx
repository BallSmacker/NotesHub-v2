import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import { getLeaderboard } from '../api/student.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import { SlidingTabs } from '../components/AeroControls.jsx';
import { formatDuration } from '../components/format.js';
import { AeroBannerHeader } from '../components/AeroVisuals.jsx';

const PERIODS = [
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'all', label: 'All time' },
];

export default function LeaderboardPage() {
  const [period, setPeriod] = useState('week');
  const { data, error, loading, reload } = useAsync(() => getLeaderboard({ period }), [period]);

  return (
    <section className="space-y-6">
      <AeroBannerHeader className="p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--text-muted)' }}>
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              Study standings
            </p>
            <h1 className="font-display mt-2 text-3xl font-semibold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
              Leaderboard
            </h1>
            <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
              Ranked by recorded PDF reading time. You can opt out anytime in{' '}
              <Link to="/settings" className="font-medium underline" style={{ color: 'var(--accent-text)' }}>
                Settings
              </Link>
              .
            </p>
          </div>

          <SlidingTabs
            layoutId="leaderboard-period"
            label="Leaderboard period"
            options={PERIODS}
            value={period}
            onChange={setPeriod}
          />
        </div>
      </AeroBannerHeader>

      {data?.currentUser && (
        <div className="aero-card flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
          <div>
            <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Your standing ({PERIODS.find((p) => p.value === period)?.label})
            </p>
            <p className="mt-0.5 text-sm font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
              {data.currentUser.optedOut
                ? 'Hidden from leaderboard'
                : data.currentUser.rank
                  ? `Rank #${data.currentUser.rank} · ${formatDuration(data.currentUser.studySeconds)}`
                  : 'No recorded study time yet for this period'}
            </p>
          </div>
          <Link to="/settings" className="text-xs font-semibold hover:underline" style={{ color: 'var(--accent-text)' }}>
            Privacy preference
          </Link>
        </div>
      )}

      {loading && <Loading variant="list" count={5} label="Loading leaderboard…" />}
      <ErrorMessage error={error} onRetry={reload} />

      {!loading && data && data.entries.length === 0 && (
        <Empty title="No study time recorded" actionLabel="Read a resource" actionTo="/">
          Once students read PDFs during this period, the standings will appear here.
        </Empty>
      )}

      {data && data.entries.length > 0 && (
        <div className="aero-glass overflow-hidden rounded-3xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  <th scope="col" className="px-5 py-3.5 w-20">Rank</th>
                  <th scope="col" className="px-5 py-3.5">Student</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Study time</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Resources</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.entries.map((e) => (
                  <tr
                    key={`${e.rank}-${e.username}`}
                    aria-current={e.isCurrentUser ? 'true' : undefined}
                    style={{ background: e.isCurrentUser ? 'var(--accent-soft)' : 'transparent' }}
                    className="transition-colors hover:bg-[var(--surface-hover)]"
                  >
                    <td className="px-5 py-3.5 font-mono text-sm font-semibold tabular-nums" style={{ color: e.rank <= 3 ? 'var(--accent-text)' : 'var(--text-secondary)' }}>
                      #{e.rank}
                    </td>
                    <td className="px-5 py-3.5 font-medium" style={{ color: 'var(--text-primary)' }}>
                      {e.username}
                      {e.isCurrentUser && (
                        <span className="ml-2 text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                          (you)
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums" style={{ color: 'var(--text-primary)' }}>
                      {formatDuration(e.studySeconds)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {e.resourcesStudied}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
