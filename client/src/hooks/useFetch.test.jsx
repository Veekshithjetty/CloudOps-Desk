import { act, renderHook, waitFor } from '@testing-library/react';
import useFetch from './useFetch';

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

test('does not expose previous-key data and ignores a delayed superseded response', async () => {
  const first = deferred();
  const second = deferred();
  const fetch = vi.fn((id) => (id === 'first' ? first.promise : second.promise));
  const { result, rerender } = renderHook(({ id }) => useFetch(() => fetch(id), [id]), {
    initialProps: { id: 'first' },
  });

  rerender({ id: 'second' });
  expect(result.current.loading).toBe(true);
  expect(result.current.data).toBeNull();

  await act(async () => second.resolve({ id: 'second' }));
  await waitFor(() => expect(result.current.data).toEqual({ id: 'second' }));
  await act(async () => first.resolve({ id: 'first' }));
  expect(result.current.data).toEqual({ id: 'second' });
});

test('clears data for the current key after a not-found response', async () => {
  const fetch = vi.fn((id) =>
    id === 'missing'
      ? Promise.reject({ response: { status: 404, data: { error: { message: 'Incident not found' } } } })
      : Promise.resolve({ id })
  );
  const { result, rerender } = renderHook(({ id }) => useFetch(() => fetch(id), [id]), {
    initialProps: { id: 'existing' },
  });
  await waitFor(() => expect(result.current.data).toEqual({ id: 'existing' }));

  rerender({ id: 'missing' });
  expect(result.current.data).toBeNull();
  await waitFor(() => expect(result.current.error).toBe('Incident not found'));
});
