import { useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteNotification, listNotifications, markAllNotificationsRead, markNotificationRead } from '../api/student.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import Pager from '../components/Pager.jsx';

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useAsync(() => listNotifications({ page }), [page]);
  const [actionError, setActionError] = useState(null);

  // Each action reloads the list. Errors from any action show in one place.
  async function act(action) {
    setActionError(null);
    try {
      await action();
      reload();
    } catch (err) {
      setActionError(err);
    }
  }

  return (
    <section>
      <h1>Notifications</h1>
      {data && <p>{data.unreadCount} unread</p>}
      <button type="button" onClick={() => act(markAllNotificationsRead)}>Mark all as read</button>
      {loading && <Loading />}
      <ErrorMessage error={error} onRetry={reload} />
      <ErrorMessage error={actionError} />
      {data && data.notifications.length === 0 && <Empty>No notifications.</Empty>}
      {data && data.notifications.length > 0 && (
        <>
          <ul>
            {data.notifications.map((n) => (
              <li key={n.id}>
                <strong>{n.title}</strong> {n.isRead ? '' : '(new)'}
                <p>{n.message}</p>
                {n.resource && <Link to={`/resources/${n.resource.id}`}>{n.resource.title}</Link>}{' '}
                {!n.isRead && <button type="button" onClick={() => act(() => markNotificationRead(n.id))}>Mark read</button>}{' '}
                <button type="button" onClick={() => act(() => deleteNotification(n.id))}>Delete</button>
              </li>
            ))}
          </ul>
          <Pager pagination={data.pagination} onPageChange={setPage} />
        </>
      )}
    </section>
  );
}
