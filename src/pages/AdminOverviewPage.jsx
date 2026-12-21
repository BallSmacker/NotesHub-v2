import { Link } from 'react-router-dom';
import { getOverview, getTopResources } from '../api/admin.js';
import { useAsync } from '../hooks/useAsync.js';
import { ErrorMessage, Loading } from '../components/StatusMessage.jsx';

export default function AdminOverviewPage() {
  const overview = useAsync(getOverview, []);
  const top = useAsync(() => getTopResources({ metric: 'downloads', period: 'month', limit: 5 }), []);
  const d = overview.data;
  return (
    <section>
      <h1>Admin overview</h1>
      <nav aria-label="Admin">
        <Link to="/admin/users">Users</Link> · <Link to="/admin/content">Content</Link> · <Link to="/admin/notifications">Broadcast</Link>
      </nav>
      {overview.loading && <Loading />}
      <ErrorMessage error={overview.error} onRetry={overview.reload} />
      {d && (
        <dl>
          <dt>Users</dt><dd>{d.users.total} ({d.users.active} active, {d.users.newLast7Days} new this week)</dd>
          <dt>Resources</dt><dd>{d.content.resources}</dd>
          <dt>Downloads</dt><dd>{d.engagement.downloads} ({d.engagement.downloadsLast7Days} this week)</dd>
          <dt>Views</dt><dd>{d.engagement.views} ({d.engagement.viewsLast7Days} this week)</dd>
          <dt>Reading time</dt><dd>{Math.round(d.engagement.readingSeconds / 3600)} hours</dd>
        </dl>
      )}
      <h2>Most downloaded this month</h2>
      {top.loading && <Loading />}
      <ErrorMessage error={top.error} onRetry={top.reload} />
      <ol>
        {top.data?.resources.map((r) => <li key={r.id}>{r.title} ({r.value})</li>)}
      </ol>
    </section>
  );
}
