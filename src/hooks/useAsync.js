import { useCallback, useEffect, useState } from 'react';

// Runs `loader` when the values in `deps` change, and gives the page { data, error, loading, reload }.
// Results from an outdated run are ignored, so fast clicks and StrictMode double-runs cannot show stale data.
// Keep `deps` the same length on every render, and include every value the loader reads.
export function useAsync(loader, deps) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ status: 'loading', data: undefined, error: null });

  useEffect(() => {
    let cancelled = false;
    setState((current) => ({ ...current, status: 'loading', error: null }));
    Promise.resolve()
      .then(loader)
      .then(
        (data) => { if (!cancelled) setState({ status: 'success', data, error: null }); },
        (error) => { if (!cancelled) setState({ status: 'error', data: undefined, error }); },
      );
    return () => { cancelled = true; };
    // `version` is internal: reload() bumps it to rerun the loader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data: state.data, error: state.error, loading: state.status === 'loading', reload };
}
