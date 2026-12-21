import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getResource } from '../api/academic.js';
import { removeBookmark, saveBookmark } from '../api/student.js';
import { downloadResourcePdf } from '../api/files.js';
import { useAuth } from '../auth/useAuth.js';
import { useAsync } from '../hooks/useAsync.js';
import { ErrorMessage, Loading } from '../components/StatusMessage.jsx';

export default function ResourcePage() {
  const { id } = useParams();
  const { isSignedIn } = useAuth();
  const { data: resource, error, loading, reload } = useAsync(() => getResource(id), [id]);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);

  // Each action reports its own error. The bookmark calls are idempotent, so repeating one is harmless.
  async function run(action, message) {
    setActionError(null);
    setNotice(null);
    try {
      await action();
      setNotice(message);
    } catch (err) {
      setActionError(err);
    }
  }

  return (
    <section>
      {loading && <Loading />}
      <ErrorMessage error={error} onRetry={reload} />
      {resource && (
        <>
          <p>{resource.semester.name} / {resource.subject.name} / {resource.section.name}</p>
          <h1>{resource.title}</h1>
          {resource.description && <p>{resource.description}</p>}
          <p>{Math.round(resource.fileSize / 1024)} KB PDF</p>
          {isSignedIn ? (
            <div>
              <Link to={`/resources/${resource.id}/read`}>Read</Link>{' '}
              <button type="button" onClick={() => run(() => downloadResourcePdf(resource.id), 'Download started.')}>
                Download
              </button>{' '}
              <button type="button" onClick={() => run(() => saveBookmark(resource.id), 'Bookmarked.')}>Save bookmark</button>{' '}
              <button type="button" onClick={() => run(() => removeBookmark(resource.id), 'Bookmark removed.')}>Remove bookmark</button>
            </div>
          ) : (
            <p><Link to="/login" state={{ from: `/resources/${resource.id}` }}>Sign in</Link> to read or download this file.</p>
          )}
          {notice && <p role="status">{notice}</p>}
          <ErrorMessage error={actionError} />
        </>
      )}
    </section>
  );
}
