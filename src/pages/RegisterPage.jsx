import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';
import { ErrorMessage } from '../components/StatusMessage.jsx';

export default function RegisterPage() {
  const { register } = useAuth();
  const [form, setForm] = useState({ name: '', username: '', password: '', recoveryCode: '' });
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const update = (key) => (e) => setForm((current) => ({ ...current, [key]: e.target.value }));

  async function onSubmit(event) {
    event.preventDefault();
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
    <section>
      <h1>Create account</h1>
      <p>Choose a recovery code and write it down. It is the only way to reset your password if you forget it.</p>
      <form onSubmit={onSubmit}>
        <label>Name <input autoComplete="name" value={form.name} onChange={update('name')} /></label>
        <label>Username <input autoComplete="username" value={form.username} onChange={update('username')} /></label>
        <label>Password <input type="password" autoComplete="new-password" value={form.password} onChange={update('password')} /></label>
        <label>Recovery code <input autoComplete="off" value={form.recoveryCode} onChange={update('recoveryCode')} /></label>
        <button type="submit" disabled={submitting}>Create account</button>
      </form>
      <ErrorMessage error={error} />
      <p><Link to="/login">Already have an account?</Link></p>
    </section>
  );
}
