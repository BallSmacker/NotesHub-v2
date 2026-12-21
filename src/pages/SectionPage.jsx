import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { listResources } from '../api/academic.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import Pager from '../components/Pager.jsx';

export default function SectionPage() {
  const { sectionId } = useParams();
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useAsync(() => listResources(sectionId, { page }), [sectionId, page]);
  return (
    <section>
      {data && <p><Link to={`/subjects/${data.section.subjectId}`}>{data.section.subjectName}</Link></p>}
      {loading && <Loading />}
      <ErrorMessage error={error} onRetry={reload} />
      {data && (
        <>
          <h1>{data.section.name}</h1>
          {data.resources.length === 0 && <Empty>No resources yet.</Empty>}
          <ul>
            {data.resources.map((r) => (
              <li key={r.id}><Link to={`/resources/${r.id}`}>{r.title}</Link></li>
            ))}
          </ul>
          <Pager pagination={data.pagination} onPageChange={setPage} />
        </>
      )}
    </section>
  );
}
