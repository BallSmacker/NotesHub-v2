import { Link } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <section className="mx-auto max-w-lg py-12">
      <div className="aero-glass rounded-[2rem] p-10 text-center">
        <p className="font-display text-6xl font-semibold" style={{ color: 'var(--accent)' }}>
          404
        </p>
        <h1 className="font-display mt-3 text-3xl font-semibold" style={{ color: 'var(--text-primary)' }}>
          Page not found
        </h1>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          The link you followed may be outdated or the resource may have been moved.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link to="/" className="aero-btn-primary rounded-full px-5 py-2.5 text-sm">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Go home
          </Link>
          <Link to="/search" className="aero-btn-secondary rounded-full px-5 py-2.5 text-sm">
            <Search className="h-4 w-4" aria-hidden="true" />
            Search library
          </Link>
        </div>
      </div>
    </section>
  );
}
