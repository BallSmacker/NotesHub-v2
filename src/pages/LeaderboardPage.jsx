import { useState } from 'react';
import { getLeaderboard } from '../api/student.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';

const PERIODS = ['week', 'month', 'all'];

export default function LeaderboardPage() {
  const [period, setPeriod] = useState('week');
  const { data, error, loading, reload } = useAsync(() => getLeaderboard({ period }), [period]);
  return (
    <section>
      <h1>Leaderboard</h1>
      <label>
        Period{' '}
        <select value={period} onChange={(e) => setPeriod(e.target.value)}>
          {PERIODS.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      {loading && <Loading />}
      <ErrorMessage error={error} onRetry={reload} />
      {data && data.entries.length === 0 && <Empty>No study time recorded for this period.</Empty>}
      {data && data.entries.length > 0 && (
        <table>
          <thead>
            <tr><th>Rank</th><th>User</th><th>Study time (min)</th><th>Resources</th></tr>
          </thead>
          <tbody>
            {data.entries.map((e) => (
              <tr key={`${e.rank}-${e.username}`} aria-current={e.isCurrentUser ? 'true' : undefined}>
                <td>{e.rank}</td>
                <td>{e.username}{e.isCurrentUser ? ' (you)' : ''}</td>
                <td>{Math.round(e.studySeconds / 60)}</td>
                <td>{e.resourcesStudied}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
