import { useState } from 'react';
import { Bell, Send } from 'lucide-react';
import { sendBroadcast } from '../api/admin.js';
import { ErrorMessage } from '../components/StatusMessage.jsx';
import AdminSubnav from '../components/AdminSubnav.jsx';
import { HoldConfirmButton } from '../components/AeroControls.jsx';
import { StatusDot } from '../components/AeroMotion.jsx';
import { useToast } from '../components/ToastProvider.jsx';

export default function AdminNotifyPage() {
  const toast = useToast();
  const [form, setForm] = useState({ title: '', message: '', resourceId: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(null);

  const update = (key) => (e) => {
    const val = e.target.value;
    setForm((current) => ({ ...current, [key]: val }));
    if (fieldErrors[key]) setFieldErrors((f) => ({ ...f, [key]: undefined }));
  };

  function validate() {
    const errs = {};
    if (!form.title.trim()) errs.title = 'Enter a notification title.';
    if (!form.message.trim()) errs.message = 'Enter a notification message.';
    return errs;
  }

  async function handleSend() {
    const errs = validate();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setError(null);
    setSent(null);
    try {
      const result = await sendBroadcast({
        title: form.title.trim(),
        message: form.message.trim(),
        resourceId: form.resourceId.trim(),
      });
      setSent(result.recipients);
      setForm({ title: '', message: '', resourceId: '' });
      toast.success(`Broadcast sent to ${result.recipients} active users.`);
    } catch (err) {
      setError(err);
      toast.error(err.message || 'Broadcast failed.');
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--text-muted)' }}>
          Administration
        </p>
        <h1 className="font-display mt-1 text-3xl font-semibold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
          Broadcast notification
        </h1>
        <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
          Send an in-app announcement to every active student account.
        </p>
      </div>

      <AdminSubnav />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="aero-glass rounded-[1.75rem] p-6 sm:p-8 lg:col-span-7 space-y-5">
          <div>
            <label htmlFor="bc-title" className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Title
            </label>
            <input
              id="bc-title"
              value={form.title}
              aria-invalid={Boolean(fieldErrors.title)}
              onChange={update('title')}
              placeholder="New Semester Notes Uploaded"
              className="aero-input"
            />
            {fieldErrors.title && <p className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>{fieldErrors.title}</p>}
          </div>

          <div>
            <label htmlFor="bc-message" className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Message
            </label>
            <textarea
              id="bc-message"
              rows={4}
              value={form.message}
              aria-invalid={Boolean(fieldErrors.message)}
              onChange={update('message')}
              placeholder="Let students know which notes or updates are now available."
              className="aero-input resize-y"
            />
            {fieldErrors.message && <p className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>{fieldErrors.message}</p>}
          </div>

          <div>
            <label htmlFor="bc-resource" className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Linked resource ID (optional)
            </label>
            <input
              id="bc-resource"
              value={form.resourceId}
              onChange={update('resourceId')}
              placeholder="UUID of a resource to link"
              className="aero-input font-mono text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <HoldConfirmButton
              tone="accent"
              duration={1000}
              holdLabel="Keep holding to broadcast…"
              onConfirm={handleSend}
              className="px-5 py-2.5 text-sm"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Hold to send broadcast
            </HoldConfirmButton>
            {sent !== null && (
              <p role="status" className="text-sm font-medium" style={{ color: 'var(--success)' }}>
                Sent to {sent} users.
              </p>
            )}
          </div>

          <ErrorMessage error={error} />
        </div>

        {/* Live student preview */}
        <aside className="lg:col-span-5">
          <div className="aero-card rounded-[1.75rem] p-6">
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--text-muted)' }}>
              Student preview
            </p>
            <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-glass-strong)] p-4">
              <div className="flex items-start gap-3">
                <span
                  className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  aria-hidden="true"
                >
                  <Bell className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {form.title.trim() || 'Notification title'}
                    </p>
                    <StatusDot tone="unread" label="New" />
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {form.message.trim() || 'Your message will appear here for every active student account.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
