import axios from 'axios';

// Access token lives in memory only (never localStorage / sessionStorage).
let accessToken = null;
let onAuthFailure = null;

export const setAccessToken = (token) => { accessToken = token; };
export const getAccessToken = () => accessToken;
export const registerAuthFailureHandler = (fn) => { onAuthFailure = fn; };

const resolveBaseURL = () => {
  const configured = import.meta.env.VITE_API_URL?.trim();
  if (!configured) return '/api';

  const normalized = configured.replace(/\/$/, '');
  return normalized.endsWith('/api') ? normalized : `${normalized}/api`;
};

const api = axios.create({
  baseURL: resolveBaseURL(),
  withCredentials: true, // send the refresh-token httpOnly cookie
});

// A bare client (no interceptors) for refresh calls to avoid recursion.
const refreshClient = axios.create({
  baseURL: resolveBaseURL(),
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// Single-flight refresh so concurrent 401s share one refresh call.
let refreshPromise = null;

const doRefresh = () => {
  if (!refreshPromise) {
    refreshPromise = refreshClient
      .post('/auth/refresh')
      .then((res) => {
        const token = res.data.accessToken;
        setAccessToken(token);
        return token;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;

    const isAuthRoute = original?.url?.includes('/auth/');

    if (status === 401 && original && !original._retry && !isAuthRoute) {
      original._retry = true;
      try {
        const token = await doRefresh();
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch (refreshErr) {
        if (onAuthFailure) onAuthFailure();
        return Promise.reject(refreshErr);
      }
    }

    return Promise.reject(error);
  }
);

export { doRefresh };
export default api;
