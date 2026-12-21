import axios from 'axios';
import { config } from '../config.js';

// Security model (details in docs/frontend.md):
// - The access token lives only in memory. It is never written to localStorage or sessionStorage.
// - The refresh token is an HttpOnly cookie. JavaScript cannot read it; the browser sends it to /auth/refresh.
// - Refresh tokens rotate on every use, so concurrent refreshes must share one request (see refreshSession).

let accessToken = null;
let inFlightRefresh = null;
let sessionHandlers = { onSessionUpdated: () => {}, onSessionEnded: () => {} };

export const getAccessToken = () => accessToken;
export const setAccessToken = (token) => { accessToken = token; };
export const clearSession = () => { accessToken = null; };
export function setSessionHandlers(handlers) { sessionHandlers = { ...sessionHandlers, ...handlers }; }

// Use for any value placed in a URL path, so a crafted route parameter cannot change which endpoint is called.
export const safeId = (value) => encodeURIComponent(String(value));

// Every failed call is rejected with an ApiError, so pages can show error.message and error.requestId.
export class ApiError extends Error {
  constructor(message, { status = 0, requestId = null, data = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status; // 0 means the server could not be reached
    this.requestId = requestId;
    this.data = data;
  }
}

function toApiError(error) {
  if (error instanceof ApiError) return error;
  const response = error.response;
  const status = response?.status ?? 0;
  const data = response?.data ?? null;
  const requestId = data?.requestId ?? response?.headers?.['x-request-id'] ?? null;
  let message = 'Something went wrong. Please try again.';
  if (typeof data?.error === 'string') message = data.error;
  else if (status === 0) message = 'Cannot reach the server. Check your connection and try again.';
  return new ApiError(message, { status, requestId, data });
}

export const http = axios.create({ baseURL: config.apiBaseUrl, withCredentials: true, timeout: 20000 });

http.interceptors.request.use((request) => {
  if (accessToken) request.headers.Authorization = `Bearer ${accessToken}`;
  else delete request.headers.Authorization;
  return request;
});

// A 401 on a normal request means the access token expired (or the account was deactivated). Refresh once and
// retry once. Public calls set skipAuthRefresh so a wrong password is reported directly.
http.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const canRetry = error.response?.status === 401 && request && !request.skipAuthRefresh && !request.retried;
    if (!canRetry) throw toApiError(error);
    try {
      await refreshSession();
    } catch {
      throw toApiError(error); // the refresh failed, so the session has already been ended
    }
    request.retried = true;
    return http(request);
  },
);

// Exchanges the refresh cookie for a new access token. Concurrent callers share one request. This matters because
// React StrictMode runs effects twice in development: two simultaneous refreshes would send the same rotated
// cookie twice, which the server treats as token theft and answers by revoking every session.
export function refreshSession() {
  if (!inFlightRefresh) {
    inFlightRefresh = requestNewAccessToken().finally(() => { inFlightRefresh = null; });
  }
  return inFlightRefresh;
}

async function requestNewAccessToken() {
  try {
    const { data } = await http.post('/auth/refresh', null, { skipAuthRefresh: true });
    accessToken = data.accessToken;
    sessionHandlers.onSessionUpdated(data.user);
    return data.user;
  } catch (error) {
    const apiError = toApiError(error);
    if (apiError.status === 401) {
      clearSession();
      sessionHandlers.onSessionEnded();
    }
    throw apiError;
  }
}
