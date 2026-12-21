import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bell, Check, CheckCheck, Trash2 } from 'lucide-react';
import { deleteNotification, listNotifications, markAllNotificationsRead, markNotificationRead } from '../api/student.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import Pager from '../components/Pager.jsx';
import { RippleButton, SlidingTabs } from '../components/AeroControls.jsx';
import { StatusDot } from '../components/AeroMotion.jsx';
import { formatRelativeDate } from '../components/format.js';
import { useToast } from '../components/ToastProvider.jsx';
import { AeroBannerHeader, AeroOrbIcon } from '../components/AeroVisuals.jsx';

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('all'); // all | unread
  const toast = useToast();
  const { data, error, loading, reload } = useAsync(
    () => listNotifications({ page, unread: filter === 'unread' ? true : undefined }),
    [page, filter],
  );
  const [actionError, setActionError] = useState(null);

  async function act(action, message) {
    setActionError(null);
    try {
      await action();
      if (message) toast.success(message);
      reload();
    } catch (err) {
      setActionError(err);
      toast.error(err.message || 'Action failed.');
    }
  }

  return (
    <section className="space-y-6">
      <AeroBannerHeader className="p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-3xl font-semibold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
              Notifications
            </h1>
            {data && data.unreadCount > 0 && (
              <StatusDot tone="unread" label={`${data.unreadCount} unread`} />
            )}
          </div>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
            Updates and announcements about newly uploaded notes and study resources.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SlidingTabs
            layoutId="notification-filter"
            label="Filter notifications"
            value={filter}
            onChange={(val) => {
              setFilter(val);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All' },
              { value: 'unread', label: 'Unread', count: data?.unreadCount },
            ]}
          />
          <RippleButton
            variant="secondary"
            disabled={!data?.unreadCount}
            onClick={() => act(markAllNotificationsRead, 'All notifications marked as read.')}
            className="px-4 py-2 text-xs sm:text-sm"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Mark all read
          </RippleButton>
        </div>
        </div>
      </AeroBannerHeader>

      {loading && <Loading variant="list" count={4} label="Loading notifications…" />}
      <ErrorMessage error={error} onRetry={reload} />
      <ErrorMessage error={actionError} />

      {!loading && data && data.notifications.length === 0 && (
        <Empty
          title={filter === 'unread' ? 'All caught up' : 'No notifications'}
          actionLabel={filter === 'unread' ? 'Show all notifications' : 'Browse semesters'}
          actionTo={filter === 'unread' ? undefined : '/'}
          onAction={filter === 'unread' ? () => setFilter('all') : undefined}
        >
          {filter === 'unread'
            ? 'You have no unread notifications right now.'
            : 'Announcements and updates from administrators will appear here.'}
        </Empty>
      )}

      {data && data.notifications.length > 0 && (
        <>
          <ul className="space-y-3">
            {data.notifications.map((n) => (
              <li
                key={n.id}
                className="aero-card rounded-2xl p-5"
                style={{
                  borderColor: n.isRead ? 'var(--border-subtle)' : 'var(--border-strong)',
                  background: n.isRead ? 'var(--surface-glass-soft)' : 'var(--surface-glass-strong)',
                }}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <AeroOrbIcon
                      size="sm"
                      background={n.isRead ? 'linear-gradient(150deg, #94a3b8 0%, #64748b 100%)' : 'var(--accent-gradient)'}
                      className="mt-0.5"
                    >
                      <Bell className="h-4 w-4" />
                    </AeroOrbIcon>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-sans text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {n.title}
                        </h2>
                        {!n.isRead && <StatusDot tone="unread" label="New" />}
                      </div>
                      <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {n.message}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--text-subtle)' }}>
                        <span className="tabular-nums">{formatRelativeDate(n.createdAt)}</span>
                        {n.resource && (
                          <Link
                            to={`/resources/${n.resource.id}`}
                            className="inline-flex items-center gap-1 font-semibold hover:underline"
                            style={{ color: 'var(--accent-text)' }}
                          >
                            {n.resource.title}
                            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-start">
                    {!n.isRead && (
                      <RippleButton
                        variant="secondary"
                        onClick={() => act(() => markNotificationRead(n.id))}
                        className="px-3 py-1.5 text-xs"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Mark read
                      </RippleButton>
                    )}
                    <button
                      type="button"
                      aria-label={`Delete notification ${n.title}`}
                      onClick={() => act(() => deleteNotification(n.id), 'Notification deleted.')}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-transparent transition-colors hover:border-[var(--danger-border)] hover:bg-[var(--danger-bg)] cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Pager pagination={data.pagination} onPageChange={setPage} />
        </>
      )}
    </section>
  );
}
