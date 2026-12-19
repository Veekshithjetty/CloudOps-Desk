import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../utils/errors';

/**
 * Runs `fn` on mount and whenever `deps` change; exposes { data, loading, error, reload }.
 * Stale responses are ignored. Previous data is kept only while refetching the same dependency key.
 */
export default function useFetch(fn, deps = []) {
  const depsKey = JSON.stringify(deps);
  // `key` records which deps the stored result belongs to, so `loading` can be derived without setState in an effect.
  const [state, setState] = useState({ data: null, error: '', key: null, refreshing: false });
  const latest = useRef(0);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });

  const fetchData = useCallback(() => {
    const id = ++latest.current;
    return fnRef
      .current()
      .then((data) => {
        if (id === latest.current) setState({ data, error: '', key: depsKey, refreshing: false });
        return data;
      })
      .catch(
        (err) => {
          if (id === latest.current) {
            setState((s) => ({
              data: s.key === depsKey ? s.data : null,
              error: getErrorMessage(err),
              key: depsKey,
              refreshing: false,
            }));
          }
          return null;
        }
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depsKey]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, error: '', refreshing: true }));
    return fetchData();
  }, [fetchData]);

  const loading = state.key !== depsKey || state.refreshing;
  return { data: state.key === depsKey ? state.data : null, error: loading ? '' : state.error, loading, reload };
}
