import axios from 'axios';

export const TOKEN_KEY = 'cloudops_token';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 15000 });
let authGeneration = 0;

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  config._authToken = token;
  config._authGeneration = authGeneration;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};
export const advanceAuthGeneration = () => {
  authGeneration += 1;
};

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const url = error.config?.url || '';
    const requestToken = error.config?._authToken;
    // Session restoration owns its own generation guard; other stale-auth checks live here.
    if (
      error.response?.status === 401 &&
      requestToken &&
      requestToken === localStorage.getItem(TOKEN_KEY) &&
      error.config?._authGeneration === authGeneration &&
      !url.startsWith('/auth/login') &&
      !url.startsWith('/auth/register') &&
      !url.startsWith('/auth/me')
    ) {
      onUnauthorized();
    }
    return Promise.reject(error);
  }
);

export default api;
