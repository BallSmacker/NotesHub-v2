import { useState } from 'react';
import { Link } from 'react-router-dom';
import { createSemester } from '../api/admin.js';
import { listSemesters } from '../api/academic.js';
import { useAsync } from '../hooks/useAsync.js';
import { ErrorMessage, Loading } from '../components/StatusMessage.jsx';

// Starter for the content screens. Editing subjects, sections and uploads comes with the admin design.
export default function AdminContentPage() {
  const { data, error, loading, reload } = useAsync(listSemesters, []);
  const [name, setName] = useState('');
  const [actionError, setActionError] = useState(null);

  async function onSubmit(event) {
    event.preventDefault();
    setActionError(null);
    try {
      await createSemester({ name: name.trim() });
      setName('');
      reload();
    } catch (err) {
      setActionError(err);
    }
  }

  return (
    <section>
      <h1>Content</h1>
      <form onSubmit={onSubmit}>
        <label>New semester name <input value={name} onChange={(e) => setName(e.target.value)} /></label>{' '}
        <button type="submit">Add semester</button>
      </form>
      <ErrorMessage error={actionError} />
      {loading && <Loading />}
      <ErrorMessage error={error} onRetry={reload} />
      <ul>
        {data?.map((s) => <li key={s.id}><Link to={`/semesters/${s.id}`}>{s.name}</Link></li>)}
      </ul>
    </section>
  );
}
