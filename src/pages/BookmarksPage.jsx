import { useState } from 'react';
import { Link } from 'react-router-dom';
import { listBookmarks, removeBookmark } from '../api/student.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import Pager from '../components/Pager.jsx';

export default function BookmarksPage() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useAsync(() => listBookmarks({ page }), [page]);
  const [actionError, setActionError] = useState(null);

  async function remove(resourceId) {
    setActionError(null);
    try {
      await removeBookmark(resourceId);
      reload();
    } catch (err) {
      setActionError(err);
    }
  }

  return (
    <section>
      <h1>Bookmarks</h1>
      {loading && <Loading />}
      <ErrorMessage error={error} onRetry={reload} />
      <ErrorMessage error={actionError} />
      {data && data.bookmarks.length === 0 && <Empty>You have no bookmarks yet.</Empty>}
      {data && data.bookmarks.length > 0 && (
        <>
          <ul>
            {data.bookmarks.map((b) => (
              <li key={b.id}>
                <Link to={`/resources/${b.id}`}>{b.title}</Link> — {b.subject.name}{' '}
                <button type="button" onClick={() => remove(b.id)}>Remove</button>
              </li>
            ))}
          </ul>
          <Pager pagination={data.pagination} onPageChange={setPage} />
        </>
      )}
    </section>
  );
}
