import { Link } from 'react-router-dom';
import { listDownloads, listViews } from '../api/student.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';

// Shows the most recent 20 of each. Paging can be added when the screen is designed.
export default function HistoryPage() {
  const downloads = useAsync(() => listDownloads({ limit: 20 }), []);
  const views = useAsync(() => listViews({ limit: 20 }), []);
  return (
    <section>
      <h1>History</h1>
      <h2>Recently viewed</h2>
      {views.loading && <Loading />}
      <ErrorMessage error={views.error} onRetry={views.reload} />
      {views.data?.views.length === 0 && <Empty>Nothing viewed yet.</Empty>}
      <ul>
        {views.data?.views.map((v) => (
          <li key={v.id}><Link to={`/resources/${v.id}`}>{v.title}</Link> — {Math.round(v.durationSeconds / 60)} min</li>
        ))}
      </ul>
      <h2>Downloads</h2>
      {downloads.loading && <Loading />}
      <ErrorMessage error={downloads.error} onRetry={downloads.reload} />
      {downloads.data?.downloads.length === 0 && <Empty>No downloads yet.</Empty>}
      <ul>
        {downloads.data?.downloads.map((d) => (
          <li key={`${d.id}-${d.downloadedAt}`}><Link to={`/resources/${d.id}`}>{d.title}</Link></li>
        ))}
      </ul>
    </section>
  );
}
