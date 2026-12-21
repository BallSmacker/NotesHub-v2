import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import { ErrorMessage } from '../components/StatusMessage.jsx';

// On success the GuestOnly guard sends the user to the page they came from.
export default function LoginPage() {
  const { signIn } = useAuth();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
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
    <section>
      <h1>Sign in</h1>
      <form onSubmit={onSubmit}>
        <label>Username <input autoComplete="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></label>
        <label>Password <input type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
        <button type="submit" disabled={submitting}>Sign in</button>
      </form>
      <ErrorMessage error={error} />
      <p><Link to="/register">Create an account</Link> · <Link to="/recover">Forgot password?</Link></p>
    </section>
  );
}
