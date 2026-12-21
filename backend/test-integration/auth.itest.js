import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, stop, api } from './helpers.js';

before(start);
after(stop);

// Refresh runs on every page load and roughly every 15 minutes per signed-in user. It must not share the
// password-guessing limiter, or a campus network behind one IP would be locked out of the app.
test('refresh is not throttled like login', async () => {
  for (let attempt = 1; attempt <= 12; attempt += 1) {
    const r = await api('POST', '/auth/refresh');
    assert.equal(r.status, 401, `attempt ${attempt}: no cookie should mean "not signed in", not "too many attempts"`);
  }
});

// A signed-in user who logs in often (new device, changed session) must not be locked out by their own successes.
test('successful logins do not count toward the limit', async () => {
  const reg = await api('POST', '/auth/register', { json: { name: 'Limit Test', username: 'limit_user', password: 'Limit-password-1', recoveryCode: 'limit-recovery-code-1' } });
  assert.equal(reg.status, 201);
  for (let attempt = 1; attempt <= 12; attempt += 1) {
    const r = await api('POST', '/auth/login', { json: { username: 'limit_user', password: 'Limit-password-1' } });
    assert.equal(r.status, 200, `successful login ${attempt}`);
  }
});

test('login stays rate limited against password guessing', async () => {
  const statuses = [];
  for (let attempt = 1; attempt <= 11; attempt += 1) {
    statuses.push((await api('POST', '/auth/login', { json: { username: 'nobody', password: 'wrong-password-123' } })).status);
  }
  assert.deepEqual(statuses.slice(0, 10), Array(10).fill(401));
  assert.equal(statuses[10], 429);
});
