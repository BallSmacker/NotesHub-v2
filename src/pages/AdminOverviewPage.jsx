import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookOpen, Clock, Download, Eye, Users } from 'lucide-react';
import { getActivity, getOverview, getTopResources } from '../api/admin.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import AdminSubnav from '../components/AdminSubnav.jsx';
import { SlidingTabs } from '../components/AeroControls.jsx';
import { CountUpNumber } from '../components/AeroMotion.jsx';
import { formatDuration, formatFileSize } from '../components/format.js';
import { AeroBannerHeader, AeroOrbIcon } from '../components/AeroVisuals.jsx';

const RANGE_OPTIONS = [
  { value: 7, label: '7 days' },
  { value: 14, label: '14 days' },
  { value: 30, label: '30 days' },
];

const METRIC_OPTIONS = [
  { value: 'downloads', label: 'Downloads' },
  { value: 'views', label: 'Views' },
  { value: 'reading', label: 'Reading time' },
];

export default function AdminOverviewPage() {
  const [days, setDays] = useState(14);
  const [metric, setMetric] = useState('downloads');

  const overview = useAsync(getOverview, []);
  const activity = useAsync(() => getActivity(days), [days]);
  const top = useAsync(() => getTopResources({ metric, period: 'month', limit: 5 }), [metric]);

  const d = overview.data;

  return (
    <section className="space-y-6">
      <AeroBannerHeader className="p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--text-muted)' }}>
          Administration
        </p>
        <h1 className="font-display mt-1 text-3xl font-semibold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
          Admin overview
        </h1>
      </AeroBannerHeader>

      <AdminSubnav />

      {overview.loading && <Loading variant="grid" count={5} label="Loading overview metrics…" />}
      <ErrorMessage error={overview.error} onRetry={overview.reload} />

      {d && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard
            icon={Users}
            label="Users"
            value={d.users.total}
            detail={`${d.users.active} active · +${d.users.newLast7Days} this week`}
          />
          <StatCard
            icon={BookOpen}
            label="Resources"
            value={d.content.resources}
            detail={`${d.content.semesters} sem · ${formatFileSize(d.content.storageBytes)}`}
          />
          <StatCard
            icon={Download}
            label="Downloads"
            value={d.engagement.downloads}
            detail={`+${d.engagement.downloadsLast7Days} this week`}
          />
          <StatCard
            icon={Eye}
            label="Views"
            value={d.engagement.views}
            detail={`+${d.engagement.viewsLast7Days} this week`}
          />
          <StatCard
            icon={Clock}
            label="Reading hours"
            value={d.engagement.readingSeconds / 3600}
            format={(n) => n.toFixed(1)}
            detail={`${d.users.activeLast7Days} active (7d)`}
          />
        </div>
      )}

      {/* Activity chart using Recharts & real getActivity(days) */}
      <div className="aero-glass rounded-[1.75rem] p-5 sm:p-7">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
              Library activity
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Daily downloads and resource views (UTC).
            </p>
          </div>
          <SlidingTabs
            layoutId="admin-activity-days"
            label="Activity range"
            options={RANGE_OPTIONS}
            value={days}
            onChange={setDays}
          />
        </div>

        {activity.loading && <div className="aero-shimmer h-[280px] rounded-2xl" />}
        <ErrorMessage error={activity.error} onRetry={activity.reload} />

        {!activity.loading && activity.data?.series && (
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activity.data.series} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="nhDownloadsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="nhViewsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--chart-2)" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="var(--chart-2)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                  tickFormatter={(v) => String(v).slice(5)}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: 'var(--surface-elevated)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: '14px',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="downloads"
                  name="Downloads"
                  stroke="var(--chart-1)"
                  strokeWidth={2}
                  fill="url(#nhDownloadsFill)"
                />
                <Area
                  type="monotone"
                  dataKey="views"
                  name="Views"
                  stroke="var(--chart-2)"
                  strokeWidth={2}
                  fill="url(#nhViewsFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Top resources */}
      <div className="aero-glass rounded-[1.75rem] p-5 sm:p-7">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
              Top resources this month
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Leading study materials by recorded student engagement.
            </p>
          </div>
          <SlidingTabs
            layoutId="admin-top-metric"
            label="Top resources metric"
            options={METRIC_OPTIONS}
            value={metric}
            onChange={setMetric}
          />
        </div>

        {top.loading && <Loading variant="list" count={3} label="Loading top resources…" />}
        <ErrorMessage error={top.error} onRetry={top.reload} />

        {!top.loading && top.data?.resources?.length === 0 && (
          <Empty title="No engagement recorded yet">
            Once students download or read resources this month, the top items will appear here.
          </Empty>
        )}

        {top.data?.resources?.length > 0 && (
          <ol className="divide-y divide-[var(--border-subtle)]">
            {top.data.resources.map((r, idx) => (
              <li key={r.id} className="flex items-center justify-between gap-4 py-3.5">
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="w-6 shrink-0 font-mono text-xs font-semibold tabular-nums" style={{ color: 'var(--text-subtle)' }}>
                    0{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <Link
                      to={`/resources/${r.id}`}
                      className="block truncate text-sm font-semibold hover:underline"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {r.title}
                    </Link>
                    <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                      {r.subject} · {r.semester}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-mono text-sm font-semibold tabular-nums" style={{ color: 'var(--accent-text)' }}>
                  {metric === 'reading' ? formatDuration(r.value) : r.value.toLocaleString()}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

function StatCard({ icon: Icon, label, value, detail, format }) {
  return (
    <div className="aero-card aero-sheen rounded-2xl p-5">
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
          {label}
        </span>
        <AeroOrbIcon size="sm" background="var(--accent-gradient)">
          <Icon className="h-4 w-4" />
        </AeroOrbIcon>
      </div>
      <p className="font-display relative z-10 mt-3 text-3xl font-semibold" style={{ color: 'var(--text-primary)' }}>
        <CountUpNumber value={value} format={format} />
      </p>
      <p className="relative z-10 mt-1 truncate text-xs tabular-nums" style={{ color: 'var(--text-subtle)' }}>
        {detail}
      </p>
    </div>
  );
}
