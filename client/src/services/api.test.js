import { AxiosError } from 'axios';
import api, { advanceAuthGeneration, setUnauthorizedHandler, TOKEN_KEY } from './api';

const deferred = () => {
  let reject;
  const promise = new Promise((_resolve, rejectPromise) => {
    reject = rejectPromise;
  });
  return { promise, reject };
};

const originalAdapter = api.defaults.adapter;

afterEach(() => {
  api.defaults.adapter = originalAdapter;
  localStorage.clear();
  advanceAuthGeneration();
  setUnauthorizedHandler(() => {});
  vi.restoreAllMocks();
});

test('a delayed 401 from an earlier token cannot invalidate the current session', async () => {
  const pending = deferred();
  let requestConfig;
  const unauthorized = vi.fn();
  setUnauthorizedHandler(unauthorized);
  localStorage.setItem(TOKEN_KEY, 'old-token');
  api.defaults.adapter = vi.fn((config) => {
    requestConfig = config;
    return pending.promise;
  });

  const response = api.get('/auth/me').catch((error) => error);
  await vi.waitFor(() => expect(requestConfig).toBeDefined());
  localStorage.setItem(TOKEN_KEY, 'new-token');
  advanceAuthGeneration();
  pending.reject(
    new AxiosError('Unauthorized', AxiosError.ERR_BAD_REQUEST, requestConfig, {}, {
      status: 401,
      data: {},
      headers: {},
      config: requestConfig,
    })
  );

  await response;
  expect(unauthorized).not.toHaveBeenCalled();
  expect(localStorage.getItem(TOKEN_KEY)).toBe('new-token');
});

test('a current session 401 still invokes the unauthorized handler', async () => {
  const unauthorized = vi.fn();
  setUnauthorizedHandler(unauthorized);
  localStorage.setItem(TOKEN_KEY, 'current-token');
  api.defaults.adapter = async (config) => {
    throw new AxiosError('Unauthorized', AxiosError.ERR_BAD_REQUEST, config, {}, {
      status: 401,
      data: {},
      headers: {},
      config,
    });
  };

  await expect(api.get('/incidents')).rejects.toMatchObject({ response: { status: 401 } });
  expect(unauthorized).toHaveBeenCalledOnce();
});
