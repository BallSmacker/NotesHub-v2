import { Link, useParams } from 'react-router-dom';
import { listSections } from '../api/academic.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';

export default function SubjectPage() {
  const { subjectId } = useParams();
  const { data, error, loading, reload } = useAsync(() => listSections(subjectId), [subjectId]);
  return (
    <section>
      {data && <p><Link to={`/semesters/${data.subject.semesterId}`}>{data.subject.semesterName}</Link></p>}
      {loading && <Loading />}
      <ErrorMessage error={error} onRetry={reload} />
      {data && (
        <>
          <h1>{data.subject.name}</h1>
          {data.sections.length === 0 && <Empty>No sections yet.</Empty>}
          <ul>
            {data.sections.map((s) => (
              <li key={s.id}><Link to={`/sections/${s.id}`}>{s.name}</Link> ({s.resourceCount} resources)</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
