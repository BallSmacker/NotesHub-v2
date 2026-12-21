import { useState } from 'react';
import { getPreferences, setLeaderboardOptOut } from '../api/student.js';
import { useAsync } from '../hooks/useAsync.js';
import { ErrorMessage, Loading } from '../components/StatusMessage.jsx';

export default function SettingsPage() {
  const { data, error, loading, reload } = useAsync(getPreferences, []);
  const [actionError, setActionError] = useState(null);

  async function toggle(event) {
    setActionError(null);
    try {
      await setLeaderboardOptOut(event.target.checked);
      reload();
    } catch (err) {
      setActionError(err);
    }
  }

  return (
    <section>
      <h1>Settings</h1>
      {loading && <Loading />}
      <ErrorMessage error={error} onRetry={reload} />
      <ErrorMessage error={actionError} />
      {data && (
        <label>
          <input type="checkbox" checked={data.leaderboardOptOut} onChange={toggle} />
          Hide me from the leaderboard
        </label>
      )}
    </section>
  );
}
