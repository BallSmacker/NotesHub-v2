import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../auth/useAuth.js';
import { ErrorMessage } from '../components/StatusMessage.jsx';
import BrandMark from '../components/BrandMark.jsx';
import { RippleButton } from '../components/AeroControls.jsx';
import { IconMorph } from '../components/AeroMotion.jsx';

// Rules mirror backend/src/validation/auth.validation.js (server remains authoritative).
function validate(values) {
  const errs = {};
  if (values.name.trim().length < 2 || values.name.trim().length > 100) errs.name = 'Name must be 2–100 characters.';
  if (!/^[a-zA-Z0-9_]{3,50}$/.test(values.username)) errs.username = '3–50 letters, numbers, or underscores only.';
  if (values.password.length < 12 || values.password.length > 128) errs.password = 'Password must be 12–128 characters.';
  if (values.recoveryCode.trim().length < 8 || values.recoveryCode.length > 128) {
    errs.recoveryCode = 'Recovery code must be 8–128 characters.';
  }
  return errs;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const [form, setForm] = useState({ name: '', username: '', password: '', recoveryCode: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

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
      await register(form);
    } catch (err) {
      setError(err);
      setSubmitting(false);
    }
  }

  return (
    <section className="mx-auto flex min-h-[70vh] max-w-md items-center py-6">
      <div className="aero-glass w-full rounded-[2rem] p-7 sm:p-9">
        <div className="mb-6">
          <BrandMark />
          <h1 className="font-display mt-5 text-3xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            Create account
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
            Join NotesHub to read, bookmark, and organize your semester study materials.
          </p>
        </div>

        <div
          className="mb-5 flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs leading-relaxed"
          style={{
            background: 'var(--warning-bg)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--warning)' }} aria-hidden="true" />
          <span>Choose a recovery code and save it somewhere safe. It is the only way to reset your password later.</span>
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Full name
            </label>
            <input
              id="reg-name"
              autoComplete="name"
              value={form.name}
              aria-invalid={Boolean(fieldErrors.name)}
              onChange={update('name')}
              className="aero-input"
              placeholder="Alex Rivera"
            />
            {fieldErrors.name && <p className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>{fieldErrors.name}</p>}
          </div>

          <div>
            <label htmlFor="reg-username" className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Username
            </label>
            <input
              id="reg-username"
              autoComplete="username"
              value={form.username}
              aria-invalid={Boolean(fieldErrors.username)}
              onChange={update('username')}
              className="aero-input"
              placeholder="alex_rivera"
            />
            {fieldErrors.username && <p className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>{fieldErrors.username}</p>}
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Password
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.password}
                aria-invalid={Boolean(fieldErrors.password)}
                onChange={update('password')}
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
            {fieldErrors.password && <p className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>{fieldErrors.password}</p>}
          </div>

          <div>
            <label htmlFor="reg-recovery" className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Recovery code
            </label>
            <input
              id="reg-recovery"
              autoComplete="off"
              value={form.recoveryCode}
              aria-invalid={Boolean(fieldErrors.recoveryCode)}
              onChange={update('recoveryCode')}
              className="aero-input font-mono text-sm"
              placeholder="At least 8 characters"
            />
            {fieldErrors.recoveryCode && (
              <p className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>{fieldErrors.recoveryCode}</p>
            )}
          </div>

          <RippleButton type="submit" variant="primary" disabled={submitting} className="mt-2 w-full py-3">
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Creating account…
              </>
            ) : (
              <>
                Create account
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </RippleButton>
        </form>

        <ErrorMessage error={error} />

        <p className="mt-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold hover:underline" style={{ color: 'var(--accent-text)' }}>
            Sign in
          </Link>
        </p>
      </div>
    </section>
  );
}
