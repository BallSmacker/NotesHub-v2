import { Link } from 'react-router-dom';
import { listSemesters } from '../api/academic.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';

export default function HomePage() {
  const { data, error, loading, reload } = useAsync(listSemesters, []);
  return (
    <section>
      <h1>Semesters</h1>
      {loading && <Loading />}
      <ErrorMessage error={error} onRetry={reload} />
      {data?.length === 0 && <Empty>No semesters yet.</Empty>}
      {data?.length > 0 && (
        <ul>
          {data.map((s) => (
            <li key={s.id}>
              <Link to={`/semesters/${s.id}`}>{s.name}</Link> ({s.subjectCount} subjects)
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
