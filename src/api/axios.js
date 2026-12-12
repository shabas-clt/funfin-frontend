import axios from 'axios';
import { clearToken, getToken } from '@/lib/authToken';
import { reportApiError } from '@/lib/sentry';

const ADMIN_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5002/api/v1';
const CLIENT_BASE_URL = import.meta.env.VITE_CLIENT_API_URL || 'http://localhost:5001/api/v1';
const AUTH_PROFILE_KEY = 'ff_admin_profile';
const AUTH_EXPIRED_EVENT = 'ff-auth-expired';
const AUTH_FORBIDDEN_EVENT = 'ff-auth-forbidden';
const TWO_FACTOR_SETUP_EVENT = 'ff-2fa-setup-required';

// Admin API client (for admin operations)
export const api = axios.create({
  baseURL: ADMIN_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Client API client (for user-facing operations like leaderboards, memes, referrals)
export const clientApi = axios.create({
  baseURL: CLIENT_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Shared request interceptor
const requestInterceptor = (config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
};

// Shared response interceptor
const responseInterceptor = (response) => response.data;

const errorInterceptor = (error) => {
  reportApiError(error);
  const status = error.response?.status;
  // No answer at all (offline, server down, refused, timed out): say so in plain words instead of
  // axios's "Network Error". A cancelled request keeps its own message so callers can ignore it.
  const unreachable = !error.response && error.code !== 'ERR_CANCELED';
  const detail = unreachable
    ? (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
      ? 'The server took too long to answer. Try again.'
      : 'Couldn’t reach the server. Check your connection and try again.')
    : error.response?.data?.detail || error.response?.data || error.message;

  // On 401, actively clear auth state and notify AuthContext to avoid stale UI state.
  if (status === 401) {
    // In a view-as tab this drops only that tab's token, never your own session.
    clearToken();
    sessionStorage.removeItem(AUTH_PROFILE_KEY);
    window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT, { detail }));
  }

  // Staff who must use 2FA but haven't set it up: send them to the setup page.
  if (status === 403 && detail === 'TWO_FACTOR_SETUP_REQUIRED') {
    window.dispatchEvent(new CustomEvent(TWO_FACTOR_SETUP_EVENT));
  }

  // Mentor endpoints can return 403 when role is no longer mentor in DB.
  // Emit an auth event so the app can reset state and redirect deterministically.
  // Best-effort calls (silentForbidden) are allowed to be refused: deleting
  // an unused upload is admin-only, and a mentor or marketing user replacing
  // a course photo must not be signed out for it.
  if (status === 403 && !error.config?.silentForbidden && typeof detail === 'string' && (
    detail.includes('Mentor role required') || detail.includes('insufficient role')
  )) {
    window.dispatchEvent(new CustomEvent(AUTH_FORBIDDEN_EVENT, { detail }));
  }

  return Promise.reject(detail);
};

// Apply interceptors to both API clients
api.interceptors.request.use(requestInterceptor);
api.interceptors.response.use(responseInterceptor, errorInterceptor);

clientApi.interceptors.request.use(requestInterceptor);
clientApi.interceptors.response.use(responseInterceptor, errorInterceptor);
