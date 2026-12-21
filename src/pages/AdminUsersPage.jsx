import { useState } from 'react';
import { Search } from 'lucide-react';
import { listUsers, updateUser } from '../api/admin.js';
import { useAuth } from '../auth/useAuth.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import Pager from '../components/Pager.jsx';
import AdminSubnav from '../components/AdminSubnav.jsx';
import { HoldConfirmButton, RippleButton, SlidingTabs } from '../components/AeroControls.jsx';
import { StatusDot } from '../components/AeroMotion.jsx';
import { useToast } from '../components/ToastProvider.jsx';

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [query, setQuery] = useState({ q: '', role: '', status: '', page: 1 });
  const [draft, setDraft] = useState('');
  const { data, error, loading, reload } = useAsync(
    () =>
      listUsers({
        q: query.q || undefined,
        role: query.role || undefined,
        status: query.status || undefined,
        page: query.page,
      }),
    [query],
  );
  const [actionError, setActionError] = useState(null);

  async function change(target, changes, msg) {
    setActionError(null);
    try {
      await updateUser(target.id, changes);
      toast.success(msg);
      reload();
    } catch (err) {
      setActionError(err);
      toast.error(err.message || 'Could not update user.');
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--text-muted)' }}>
          Administration
        </p>
        <h1 className="font-display mt-1 text-3xl font-semibold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
          Users
        </h1>
      </div>

      <AdminSubnav />

      <div className="aero-glass flex flex-col gap-4 rounded-[1.75rem] p-5 sm:p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQuery((curr) => ({ ...curr, q: draft.trim(), page: 1 }));
          }}
          role="search"
          className="flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--text-subtle)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Search by name or username…"
              aria-label="Search users"
              className="aero-input !rounded-full !pl-10 !pr-4 text-sm"
            />
          </div>
          <RippleButton type="submit" variant="primary" className="px-5 py-2 text-sm">
            Search
          </RippleButton>
        </form>

        <div className="flex flex-wrap items-center gap-3">
          <SlidingTabs
            layoutId="admin-user-role"
            label="Filter by role"
            value={query.role}
            onChange={(val) => setQuery((curr) => ({ ...curr, role: val, page: 1 }))}
            options={[
              { value: '', label: 'All roles' },
              { value: 'user', label: 'Students' },
              { value: 'admin', label: 'Admins' },
            ]}
          />
          <SlidingTabs
            layoutId="admin-user-status"
            label="Filter by status"
            value={query.status}
            onChange={(val) => setQuery((curr) => ({ ...curr, status: val, page: 1 }))}
            options={[
              { value: '', label: 'Any status' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
        </div>
      </div>

      {loading && <Loading variant="list" count={5} label="Loading users…" />}
      <ErrorMessage error={error} onRetry={reload} />
      <ErrorMessage error={actionError} />

      {!loading && data && data.users.length === 0 && (
        <Empty
          title="No users found"
          actionLabel="Clear filters"
          onAction={() => {
            setDraft('');
            setQuery({ q: '', role: '', status: '', page: 1 });
          }}
        >
          No accounts match your current search or filter settings.
        </Empty>
      )}

      {data && data.users.length > 0 && (
        <>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Tip: Press and hold destructive controls (Deactivate, Remove admin) to confirm.
          </p>
          <div className="aero-glass overflow-hidden rounded-3xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    <th scope="col" className="px-5 py-3.5">Username</th>
                    <th scope="col" className="px-5 py-3.5">Name</th>
                    <th scope="col" className="px-5 py-3.5">Role</th>
                    <th scope="col" className="px-5 py-3.5">Status</th>
                    <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {data.users.map((u) => {
                    const self = u.id === me.id;
                    return (
                      <tr key={u.id} className="transition-colors hover:bg-[var(--surface-hover)]">
                        <td className="px-5 py-3.5 font-mono text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                          {u.username}
                          {self && <span className="ml-1.5 font-sans" style={{ color: 'var(--accent-text)' }}>(you)</span>}
                        </td>
                        <td className="px-5 py-3.5" style={{ color: 'var(--text-secondary)' }}>
                          {u.name}
                        </td>
                        <td className="px-5 py-3.5 capitalize" style={{ color: 'var(--text-secondary)' }}>
                          {u.role}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusDot tone={u.isActive ? 'active' : 'muted'} label={u.isActive ? 'Active' : 'Inactive'} />
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {u.isActive ? (
                              <HoldConfirmButton
                                disabled={self}
                                holdLabel="Hold to deactivate…"
                                onConfirm={() => change(u, { isActive: false }, `Deactivated @${u.username}.`)}
                              >
                                Deactivate
                              </HoldConfirmButton>
                            ) : (
                              <RippleButton
                                variant="secondary"
                                disabled={self}
                                onClick={() => change(u, { isActive: true }, `Activated @${u.username}.`)}
                                className="px-3.5 py-1.5 text-xs"
                              >
                                Activate
                              </RippleButton>
                            )}

                            {u.role === 'admin' ? (
                              <HoldConfirmButton
                                disabled={self}
                                holdLabel="Hold to demote…"
                                onConfirm={() => change(u, { role: 'user' }, `Removed admin from @${u.username}.`)}
                              >
                                Remove admin
                              </HoldConfirmButton>
                            ) : (
                              <RippleButton
                                variant="secondary"
                                disabled={self}
                                onClick={() => change(u, { role: 'admin' }, `Granted admin to @${u.username}.`)}
                                className="px-3.5 py-1.5 text-xs"
                              >
                                Make admin
                              </RippleButton>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <Pager pagination={data.pagination} onPageChange={(page) => setQuery((q) => ({ ...q, page }))} />
        </>
      )}
    </section>
  );
}
