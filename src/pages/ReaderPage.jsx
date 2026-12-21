import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchResourcePdfUrl } from '../api/files.js';
import { ErrorMessage, Loading } from '../components/StatusMessage.jsx';

// Shows the PDF from a temporary local URL. The URL is released when the page changes or closes.
// Reading-time tracking is not connected yet (see docs/frontend.md).
export default function ReaderPage() {
  const { id } = useParams();
  const [src, setSrc] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let objectUrl = null;
    fetchResourcePdfUrl(id).then(
      (url) => {
        if (cancelled) { URL.revokeObjectURL(url); return; }
        objectUrl = url;
        setSrc(url);
      },
      (err) => { if (!cancelled) setError(err); },
    );
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setSrc(null);
    };
  }, [id]);

  return (
    <section>
      <p><Link to={`/resources/${id}`}>Back to resource</Link></p>
      <ErrorMessage error={error} />
      {!src && !error && <Loading label="Loading PDF…" />}
      {src && <iframe title="Resource PDF" src={src} width="100%" height="800" />}
    </section>
  );
}
