import { useState } from 'react';
import { Monitor, Moon, Sun, Trash2 } from 'lucide-react';
import {
  getPreferences,
  listPushSubscriptions,
  removePushSubscription,
  setLeaderboardOptOut,
} from '../api/student.js';
import { useAsync } from '../hooks/useAsync.js';
import { ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import { AeroCheckbox, SlidingTabs } from '../components/AeroControls.jsx';
import { Accordion } from '../components/AeroMotion.jsx';
import { useTheme } from '../components/ThemeProvider.jsx';
import { useToast } from '../components/ToastProvider.jsx';
import { formatDate } from '../components/format.js';
import { AeroBannerHeader } from '../components/AeroVisuals.jsx';

const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: <Sun className="h-3.5 w-3.5" aria-hidden="true" /> },
  { value: 'dark', label: 'Dark', icon: <Moon className="h-3.5 w-3.5" aria-hidden="true" /> },
  { value: 'system', label: 'System', icon: <Monitor className="h-3.5 w-3.5" aria-hidden="true" /> },
];

export default function SettingsPage() {
  const { preference, setPreference } = useTheme();
  const toast = useToast();
  const { data, error, loading, reload } = useAsync(getPreferences, []);
  const devices = useAsync(listPushSubscriptions, []);
  const [actionError, setActionError] = useState(null);
  const [savingPref, setSavingPref] = useState(false);

  async function toggleOptOut(event) {
    const next = event.target.checked;
    setActionError(null);
    setSavingPref(true);
    try {
      await setLeaderboardOptOut(next);
      toast.success(next ? 'You are now hidden from the leaderboard.' : 'You are now visible on the leaderboard.');
      reload();
    } catch (err) {
      setActionError(err);
      toast.error(err.message || 'Could not update preference.');
    } finally {
      setSavingPref(false);
    }
  }

  async function handleRemoveDevice(id) {
    try {
      await removePushSubscription(id);
      toast.info('Device removed.');
      devices.reload();
    } catch (err) {
      toast.error(err.message || 'Could not remove device.');
    }
  }

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <AeroBannerHeader className="p-6 sm:p-8">
        <h1 className="font-display text-3xl font-semibold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
          Settings
        </h1>
        <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
          Manage your theme preference and account privacy controls.
        </p>
      </AeroBannerHeader>

      {/* Appearance */}
      <div className="aero-glass rounded-[1.75rem] p-6 sm:p-8">
        <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
          Appearance
        </h2>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
          Choose between the airy sky light theme, deep abyssal dark theme, or match your device setting.
        </p>
        <div className="mt-5">
          <SlidingTabs
            layoutId="settings-theme-tabs"
            label="Theme preference"
            options={THEME_OPTIONS}
            value={preference}
            onChange={(val) => {
              setPreference(val);
              toast.info(`Theme set to ${val}.`);
            }}
          />
        </div>
      </div>

      {/* Privacy */}
      <div className="aero-glass rounded-[1.75rem] p-6 sm:p-8 space-y-4">
        <div>
          <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            Privacy
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Control how your study activity appears to other students.
          </p>
        </div>

        {loading && <Loading variant="inline" label="Loading preferences…" />}
        <ErrorMessage error={error} onRetry={reload} />
        <ErrorMessage error={actionError} />

        {data && (
          <AeroCheckbox
            checked={data.leaderboardOptOut}
            disabled={savingPref}
            onChange={toggleOptOut}
            label="Hide me from the leaderboard"
            description="When enabled, your username and reading time are excluded from public study rankings."
          />
        )}
      </div>

      {/* Registered push devices accordion (#18) */}
      <Accordion
        title="Push notification devices"
        subtitle="Manage saved notification subscriptions"
        meta={devices.data ? `${devices.data.length} registered` : undefined}
      >
        <p className="mb-4 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          The backend stores device subscriptions, though automated push delivery is not enabled yet. In-app
          notifications appear on your Notifications page.
        </p>
        {devices.loading && <Loading variant="inline" label="Loading devices…" />}
        <ErrorMessage error={devices.error} onRetry={devices.reload} />
        {devices.data?.length === 0 && (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            No devices registered.
          </p>
        )}
        {devices.data?.length > 0 && (
          <ul className="space-y-2">
            {devices.data.map((d) => (
              <li
                key={d.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-glass-soft)] px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium" style={{ color: 'var(--text-primary)' }}>
                    {d.deviceName || 'Unnamed device'}
                  </p>
                  <p className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {d.provider} · Added {formatDate(d.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${d.deviceName || 'device'}`}
                  onClick={() => handleRemoveDevice(d.id)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--danger-bg)] cursor-pointer"
                  style={{ color: 'var(--danger)' }}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Accordion>
    </section>
  );
}
