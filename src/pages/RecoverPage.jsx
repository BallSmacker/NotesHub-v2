import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { recoverAccount } from '../api/auth.js';
import { ErrorMessage } from '../components/StatusMessage.jsx';
import BrandMark from '../components/BrandMark.jsx';
import { RippleButton } from '../components/AeroControls.jsx';
import { IconMorph } from '../components/AeroMotion.jsx';

function validate(values) {
  const errs = {};
  if (!values.username.trim()) errs.username = 'Enter your username.';
  if (values.recoveryCode.length < 8 || values.recoveryCode.length > 128) errs.recoveryCode = 'Enter your 8–128 character recovery code.';
  if (values.newPassword.length < 12 || values.newPassword.length > 128) errs.newPassword = 'New password must be 12–128 characters.';
  return errs;
}

export default function RecoverPage() {
  const [form, setForm] = useState({ username: '', recoveryCode: '', newPassword: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const update = (key) => (e) => {
    const val = e.target.value;
    setForm((current) => ({ ...current, [key]: val }));
    if (fieldErrors[key]) setFieldErrors((f) => ({ ...f, [key]: undefined }));
  };

  async function onSubmit(event) {
    event.preventDefault();
    const errs = validate(form);
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setError(null);
    setSubmitting(true);
    try {
      await recoverAccount(form);
      setDone(true);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <section className="mx-auto flex min-h-[70vh] max-w-md items-center py-6">
        <div className="aero-glass w-full rounded-[2rem] p-8 text-center">
          <span
            className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full"
            style={{ background: 'var(--success-bg)', color: 'var(--success)' }}
          >
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </span>
          <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            Password updated
          </h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
            Your password has been changed. Sign in with your new password to continue.
          </p>
          <Link to="/login" className="aero-btn-primary mt-6 rounded-full px-6 py-2.5 text-sm">
            Sign in
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto flex min-h-[70vh] max-w-md items-center py-6">
      <div className="aero-glass w-full rounded-[2rem] p-7 sm:p-9">
        <div className="mb-6">
          <BrandMark />
          <h1 className="font-display mt-5 text-3xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            Reset password
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
            Enter your username and saved recovery code to set a new password.
          </p>
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="rec-username" className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Username
            </label>
            <input
              id="rec-username"
              autoComplete="username"
              value={form.username}
              aria-invalid={Boolean(fieldErrors.username)}
              onChange={update('username')}
              className="aero-input"
            />
            {fieldErrors.username && <p className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>{fieldErrors.username}</p>}
          </div>

          <div>
            <label htmlFor="rec-code" className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Recovery code
            </label>
            <input
              id="rec-code"
              autoComplete="off"
              value={form.recoveryCode}
              aria-invalid={Boolean(fieldErrors.recoveryCode)}
              onChange={update('recoveryCode')}
              className="aero-input font-mono text-sm"
            />
            {fieldErrors.recoveryCode && <p className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>{fieldErrors.recoveryCode}</p>}
          </div>

          <div>
            <label htmlFor="rec-password" className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              New password
            </label>
            <div className="relative">
              <input
                id="rec-password"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.newPassword}
                aria-invalid={Boolean(fieldErrors.newPassword)}
                onChange={update('newPassword')}
                className="aero-input pr-11"
                placeholder="At least 12 characters"
              />
              <button
                type="button"
                aria-label={showPw ? 'Hide password' : 'Show password'}
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <IconMorph toggled={showPw} IconA={Eye} IconB={EyeOff} className="h-4 w-4" />
              </button>
            </div>
            {fieldErrors.newPassword && <p className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>{fieldErrors.newPassword}</p>}
          </div>

          <RippleButton type="submit" variant="primary" disabled={submitting} className="mt-2 w-full py-3">
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Updating password…
              </>
            ) : (
              'Change password'
            )}
          </RippleButton>
        </form>

        <ErrorMessage error={error} />

        <p className="mt-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          <Link to="/login" className="font-semibold hover:underline" style={{ color: 'var(--accent-text)' }}>
            Back to sign in
          </Link>
        </p>
      </div>
    </section>
  );
}
