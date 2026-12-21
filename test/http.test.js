import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { http, ApiError, refreshSession, clearSession, setAccessToken, getAccessToken, setSessionHandlers } from '../src/api/http.js';
import { login, logout } from '../src/api/auth.js';

const USER = { id: 'u1', name: 'Ann', username: 'ann', role: 'user' };

// Replaces the network with a table of fake routes. Each handler returns [status, body].
// Every request is recorded so tests can check exactly which calls were made.
function fakeApi(routes) {
  const requests = [];
  http.defaults.adapter = async (config) => {
    const route = ((config.baseURL || '') + config.url).replace('/api/v1', '');
    const method = config.method.toUpperCase();
    const key = `${method} ${route}`;
    requests.push({ key, auth: config.headers.Authorization, body: config.data });
    const handler = routes[key];
    if (!handler) throw new Error(`No fake route for ${key}`);
    const [status, data] = handler(config);
    const response = { data, status, statusText: '', headers: {}, config, request: {} };
    if (status >= 200 && status < 300) return response;
    throw Object.assign(new Error(`Request failed with status code ${status}`), { config, response, isAxiosError: true });
  };
  return requests;
}

beforeEach(() => {
  clearSession();
  setSessionHandlers({ onSessionUpdated: () => {}, onSessionEnded: () => {} });
});

test('concurrent refreshes share one request, so the rotating refresh token is used only once', async () => {
  let n = 0;
  const requests = fakeApi({ 'POST /auth/refresh': () => [200, { accessToken: `t${++n}`, user: USER }] });
  const users = await Promise.all([refreshSession(), refreshSession(), refreshSession()]);
  assert.equal(requests.filter((r) => r.key === 'POST /auth/refresh').length, 1);
  assert.equal(getAccessToken(), 't1');
  assert.deepEqual(users, [USER, USER, USER]);
});

test('a 401 on a normal request refreshes once and retries with the new token', async () => {
  setAccessToken('expired');
  const requests = fakeApi({
    'GET /me/bookmarks': (config) => (config.headers.Authorization === 'Bearer fresh'
      ? [200, { bookmarks: [], pagination: {} }]
      : [401, { error: 'Invalid or expired access token' }]),
    'POST /auth/refresh': () => [200, { accessToken: 'fresh', user: USER }],
  });
  const body = await http.get('/me/bookmarks').then((r) => r.data);
  assert.deepEqual(body.bookmarks, []);
  assert.deepEqual(requests.map((r) => r.key), ['GET /me/bookmarks', 'POST /auth/refresh', 'GET /me/bookmarks']);
});

test('when the refresh fails too, the session ends and the caller gets the original error', async () => {
  setAccessToken('expired');
  let ended = 0;
  setSessionHandlers({ onSessionEnded: () => { ended += 1; } });
  fakeApi({
    'GET /me/bookmarks': () => [401, { error: 'Account unavailable' }],
    'POST /auth/refresh': () => [401, { error: 'Refresh session is invalid or expired' }],
  });
  await assert.rejects(http.get('/me/bookmarks'), (error) => error instanceof ApiError
    && error.status === 401 && error.message === 'Account unavailable');
  assert.equal(getAccessToken(), null);
  assert.equal(ended, 1);
});

test('a wrong password is reported directly and never triggers a refresh', async () => {
  const requests = fakeApi({ 'POST /auth/login': () => [401, { error: 'Invalid username or password' }] });
  await assert.rejects(login({ username: 'ann', password: 'nope' }), { status: 401, message: 'Invalid username or password' });
  assert.deepEqual(requests.map((r) => r.key), ['POST /auth/login']);
});

test('a request is retried at most once, so a persistent 401 cannot loop', async () => {
  setAccessToken('a');
  const requests = fakeApi({
    'GET /me/bookmarks': () => [401, { error: 'Invalid or expired access token' }],
    'POST /auth/refresh': () => [200, { accessToken: 'b', user: USER }],
  });
  await assert.rejects(http.get('/me/bookmarks'), { status: 401 });
  assert.equal(requests.filter((r) => r.key === 'GET /me/bookmarks').length, 2);
  assert.equal(requests.filter((r) => r.key === 'POST /auth/refresh').length, 1);
});

test('server errors become ApiError with the server message and request id', async () => {
  fakeApi({ 'GET /search': () => [400, { error: 'Search query must be 2 to 100 characters', requestId: 'req-123' }] });
  await assert.rejects(http.get('/search'), (error) => error instanceof ApiError
    && error.status === 400 && error.requestId === 'req-123' && error.message.includes('2 to 100'));
});

test('an unreachable server gives status 0 and a readable message', async () => {
  http.defaults.adapter = async (config) => { throw Object.assign(new Error('Network Error'), { config, code: 'ERR_NETWORK' }); };
  await assert.rejects(http.get('/semesters'), (error) => error instanceof ApiError
    && error.status === 0 && /Cannot reach the server/.test(error.message));
});

test('signing out clears the token even when the server cannot be reached', async () => {
  setAccessToken('live');
  http.defaults.adapter = async (config) => { throw Object.assign(new Error('Network Error'), { config }); };
  await assert.rejects(logout());
  assert.equal(getAccessToken(), null);
});

test('public calls send no bearer token, and signed-in calls send the current one', async () => {
  const requests = fakeApi({
    'GET /semesters': () => [200, { semesters: [] }],
    'GET /me/bookmarks': () => [200, { bookmarks: [], pagination: {} }],
  });
  await http.get('/semesters');
  assert.equal(requests[0].auth, undefined);
  setAccessToken('live');
  await http.get('/me/bookmarks');
  assert.equal(requests[1].auth, 'Bearer live');
});
