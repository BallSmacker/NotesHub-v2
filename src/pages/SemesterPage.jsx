import { Link, useParams } from 'react-router-dom';
import { listSubjects } from '../api/academic.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';

export default function SemesterPage() {
  const { semesterId } = useParams();
  const { data, error, loading, reload } = useAsync(() => listSubjects(semesterId), [semesterId]);
  return (
    <section>
      <p><Link to="/">All semesters</Link></p>
      {loading && <Loading />}
      <ErrorMessage error={error} onRetry={reload} />
      {data && (
        <>
          <h1>{data.semester.name}</h1>
          {data.subjects.length === 0 && <Empty>No subjects yet.</Empty>}
          <ul>
            {data.subjects.map((s) => (
              <li key={s.id}><Link to={`/subjects/${s.id}`}>{s.name}</Link> ({s.sectionCount} sections)</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
