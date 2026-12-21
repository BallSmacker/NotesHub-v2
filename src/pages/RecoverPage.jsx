import { useState } from 'react';
import { Link } from 'react-router-dom';
import { recoverAccount } from '../api/auth.js';
import { ErrorMessage } from '../components/StatusMessage.jsx';

export default function RecoverPage() {
  const [form, setForm] = useState({ username: '', recoveryCode: '', newPassword: '' });
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);
  const update = (key) => (e) => setForm((current) => ({ ...current, [key]: e.target.value }));

  async function onSubmit(event) {
    event.preventDefault();
    setError(null);
    try {
      await recoverAccount(form);
      setDone(true);
    } catch (err) {
      setError(err);
    }
  }

  if (done) {
    return (
      <section>
        <p>Your password has been changed.</p>
        <p><Link to="/login">Sign in</Link></p>
      </section>
    );
  }

  return (
    <section>
      <h1>Reset password</h1>
      <form onSubmit={onSubmit}>
        <label>Username <input autoComplete="username" value={form.username} onChange={update('username')} /></label>
        <label>Recovery code <input autoComplete="off" value={form.recoveryCode} onChange={update('recoveryCode')} /></label>
        <label>New password <input type="password" autoComplete="new-password" value={form.newPassword} onChange={update('newPassword')} /></label>
        <button type="submit">Change password</button>
      </form>
      <ErrorMessage error={error} />
    </section>
  );
}
