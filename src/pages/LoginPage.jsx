import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../auth/useAuth.js';
import { ErrorMessage } from '../components/StatusMessage.jsx';
import BrandMark from '../components/BrandMark.jsx';
import { RippleButton } from '../components/AeroControls.jsx';
import { IconMorph } from '../components/AeroMotion.jsx';
import { AeroBubble } from '../components/AeroVisuals.jsx';

// Micro-interaction #29: Inline validation integrated cleanly with server API error handling.
export default function LoginPage() {
  const { signIn } = useAuth();
  const [form, setForm] = useState({ username: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function validate(values) {
    const errs = {};
    if (!values.username.trim()) errs.username = 'Enter your username.';
    if (!values.password) errs.password = 'Enter your password.';
    return errs;
  }

  async function onSubmit(event) {
    event.preventDefault();
    const errs = validate(form);
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setError(null);
    setSubmitting(true);
    try {
      await signIn(form);
    } catch (err) {
      setError(err);
      setSubmitting(false);
    }
  }

  return (
    <section className="relative mx-auto flex min-h-[70vh] max-w-md items-center py-6">
      <AeroBubble size={72} blur={0.5} opacity={0.62} delay={-2} className="pointer-events-none absolute -left-10 top-12 hidden sm:block" />
      <AeroBubble size={44} opacity={0.78} delay={-5} className="pointer-events-none absolute -right-8 bottom-14 hidden sm:block" />
      <div className="aero-glass aero-sheen w-full overflow-hidden rounded-[2rem] p-7 sm:p-9">
        <div className="mb-6">
          <BrandMark />
          <h1 className="font-display mt-5 text-3xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            Welcome back
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
            Sign in to read PDFs, save bookmarks, and track your study history.
          </p>
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="login-username" className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Username
            </label>
            <input
              id="login-username"
              autoComplete="username"
              value={form.username}
              aria-invalid={Boolean(fieldErrors.username)}
              onChange={(e) => {
                setForm({ ...form, username: e.target.value });
                if (fieldErrors.username) setFieldErrors((f) => ({ ...f, username: undefined }));
              }}
              className="aero-input"
              placeholder="your_username"
            />
            {fieldErrors.username && (
              <p className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>
                {fieldErrors.username}
              </p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="login-password" className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Password
              </label>
              <Link to="/recover" className="text-xs font-medium hover:underline" style={{ color: 'var(--accent-text)' }}>
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                value={form.password}
                aria-invalid={Boolean(fieldErrors.password)}
                onChange={(e) => {
                  setForm({ ...form, password: e.target.value });
                  if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
                }}
                className="aero-input pr-11"
                placeholder="••••••••••••"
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
            {fieldErrors.password && (
              <p className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>
                {fieldErrors.password}
              </p>
            )}
          </div>

          <RippleButton type="submit" variant="primary" disabled={submitting} className="mt-2 w-full py-3">
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Signing in…
              </>
            ) : (
              <>
                Sign in
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </RippleButton>
        </form>

        <ErrorMessage error={error} />

        <p className="mt-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          New to NotesHub?{' '}
          <Link to="/register" className="font-semibold hover:underline" style={{ color: 'var(--accent-text)' }}>
            Create an account
          </Link>
        </p>
      </div>
    </section>
  );
}
