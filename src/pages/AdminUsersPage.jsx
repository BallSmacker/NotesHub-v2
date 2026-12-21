import { useState } from 'react';
import { listUsers, updateUser } from '../api/admin.js';
import { useAuth } from '../auth/useAuth.js';
import { useAsync } from '../hooks/useAsync.js';
import { ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import Pager from '../components/Pager.jsx';

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const [query, setQuery] = useState({ q: '', page: 1 });
  const [draft, setDraft] = useState('');
  const { data, error, loading, reload } = useAsync(
    () => listUsers({ q: query.q || undefined, page: query.page }),
    [query],
  );
  const [actionError, setActionError] = useState(null);

  // The server refuses to let an admin change their own role or status; those buttons are disabled here too.
  async function change(target, changes) {
    setActionError(null);
    try {
      await updateUser(target.id, changes);
      reload();
    } catch (err) {
      setActionError(err);
    }
  }

  return (
    <section>
      <h1>Users</h1>
      <form onSubmit={(e) => { e.preventDefault(); setQuery({ q: draft.trim(), page: 1 }); }} role="search">
        <label>Search by name or username <input value={draft} onChange={(e) => setDraft(e.target.value)} /></label>{' '}
        <button type="submit">Search</button>
      </form>
      {loading && <Loading />}
      <ErrorMessage error={error} onRetry={reload} />
      <ErrorMessage error={actionError} />
      {data && (
        <>
          <table>
            <thead><tr><th>Username</th><th>Name</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {data.users.map((u) => {
                const self = u.id === me.id;
                return (
                  <tr key={u.id}>
                    <td>{u.username}</td>
                    <td>{u.name}</td>
                    <td>{u.role}</td>
                    <td>{u.isActive ? 'Active' : 'Inactive'}</td>
                    <td>
                      <button type="button" disabled={self} onClick={() => change(u, { isActive: !u.isActive })}>
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>{' '}
                      <button type="button" disabled={self} onClick={() => change(u, { role: u.role === 'admin' ? 'user' : 'admin' })}>
                        {u.role === 'admin' ? 'Remove admin' : 'Make admin'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Pager pagination={data.pagination} onPageChange={(page) => setQuery((q) => ({ ...q, page }))} />
        </>
      )}
    </section>
  );
}
