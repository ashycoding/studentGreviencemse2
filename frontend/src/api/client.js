import axios from 'axios';

const normalizeBaseUrl = (url) => (url || 'http://localhost:5000').replace(/\/+$/, '');

export const API_BASE_URL = normalizeBaseUrl(import.meta.env.VITE_API_URL);

const SESSION_KEY = 'campusresolve_session';

export const getStoredSession = () => {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || localStorage.getItem('user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.token ? parsed : null;
  } catch {
    return null;
  }
};

export const setStoredSession = (session) => {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  localStorage.removeItem('user');
};

export const clearStoredSession = () => {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem('user');
};

let onUnauthorizedCallback = null;
export const registerUnauthorizedHandler = (cb) => {
  onUnauthorizedCallback = cb;
};

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const session = getStoredSession();
  if (session?.token) {
    config.headers.Authorization = `Bearer ${session.token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isAuthAttempt =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (status === 401 && !isAuthAttempt && typeof onUnauthorizedCallback === 'function') {
      onUnauthorizedCallback();
    }
    return Promise.reject(error);
  }
);

export default api;
