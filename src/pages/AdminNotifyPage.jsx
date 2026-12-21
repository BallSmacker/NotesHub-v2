import { useState } from 'react';
import { sendBroadcast } from '../api/admin.js';
import { ErrorMessage } from '../components/StatusMessage.jsx';

export default function AdminNotifyPage() {
  const [form, setForm] = useState({ title: '', message: '', resourceId: '' });
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(null);
  const update = (key) => (e) => setForm((current) => ({ ...current, [key]: e.target.value }));

  async function onSubmit(event) {
    event.preventDefault();
    setError(null);
    setSent(null);
    try {
      const result = await sendBroadcast({ title: form.title, message: form.message, resourceId: form.resourceId.trim() });
      setSent(result.recipients);
    } catch (err) {
      setError(err);
    }
  }

  return (
    <section>
      <h1>Broadcast notification</h1>
      <p>Sends an in-app notification to every active user.</p>
      <form onSubmit={onSubmit}>
        <label>Title <input value={form.title} onChange={update('title')} /></label>
        <label>Message <textarea value={form.message} onChange={update('message')} /></label>
        <label>Linked resource ID (optional) <input value={form.resourceId} onChange={update('resourceId')} /></label>
        <button type="submit">Send</button>
      </form>
      {sent !== null && <p role="status">Sent to {sent} users.</p>}
      <ErrorMessage error={error} />
    </section>
  );
}
