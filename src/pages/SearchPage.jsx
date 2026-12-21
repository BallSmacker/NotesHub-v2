import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { search } from '../api/academic.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import Pager from '../components/Pager.jsx';

// The query lives in the URL (?q=...), so a search can be shared or bookmarked.
export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const page = Number(params.get('page') ?? 1);
  const [draft, setDraft] = useState(q);
  const { data, error, loading, reload } = useAsync(
    () => (q ? search({ q, page }) : Promise.resolve(null)),
    [q, page],
  );

  function onSubmit(event) {
    event.preventDefault();
    setParams(draft.trim() ? { q: draft.trim() } : {});
  }

  return (
    <section>
      <h1>Search</h1>
      <form onSubmit={onSubmit} role="search">
        <label>
          Search resources
          <input value={draft} onChange={(e) => setDraft(e.target.value)} />
        </label>{' '}
        <button type="submit">Search</button>
      </form>
      {loading && <Loading />}
      <ErrorMessage error={error} onRetry={reload} />
      {data && data.resources.length === 0 && <Empty>No resources match “{q}”.</Empty>}
      {data && data.resources.length > 0 && (
        <>
          <ul>
            {data.resources.map((r) => (
              <li key={r.id}>
                <Link to={`/resources/${r.id}`}>{r.title}</Link> — {r.subject.name}, {r.semester.name}
              </li>
            ))}
          </ul>
          <Pager pagination={data.pagination} onPageChange={(p) => setParams({ q, page: String(p) })} />
        </>
      )}
    </section>
  );
}
