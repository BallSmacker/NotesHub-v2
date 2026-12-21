import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuthenticate } from '../src/middleware/auth.middleware.js';
import { createAccessToken } from '../src/utils/token.js';
import { describeError } from '../src/utils/logger.js';

const USER_ID = '3f2c8f0e-6d0a-4b8e-9a53-1d2f6c7b9a10';
const mockResponse = () => ({ statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } });
async function run(lookup, role = 'admin') {
  const token = await createAccessToken({ id: USER_ID, role });
  const req = { get: () => `Bearer ${token}` };
  const res = mockResponse();
  const outcome = { nextCalled: false, nextError: undefined };
  await createAuthenticate(lookup)(req, res, (error) => { outcome.nextCalled = true; outcome.nextError = error; });
  return { req, res, ...outcome };
}

test('authentication takes the role from the database, not from the token', async () => {
  const { req, nextCalled, nextError } = await run(async () => ({ role: 'user', is_active: true }), 'admin');
  assert.equal(nextCalled, true);
  assert.equal(nextError, undefined);
  assert.deepEqual(req.auth, { id: USER_ID, role: 'user' });
});

test('authentication rejects a valid token whose account is deactivated', async () => {
  const { res, nextCalled } = await run(async () => ({ role: 'user', is_active: false }));
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.error, 'Account unavailable');
  assert.equal(nextCalled, false);
});

test('authentication rejects a valid token whose account no longer exists', async () => {
  const { res, nextCalled } = await run(async () => null);
  assert.equal(res.statusCode, 401);
  assert.equal(nextCalled, false);
});

test('a database failure during authentication is passed on as an error, not reported as a 401', async () => {
  const failure = new Error('db down');
  const { res, nextError } = await run(async () => { throw failure; });
  assert.equal(nextError, failure);
  assert.equal(res.body, null);
});

test('error descriptions redact filesystem paths and cap length', () => {
  const text = describeError(Object.assign(new Error("ENOSPC: no space left on device, write '/srv/app/storage/pdfs/.incoming/abc.part'"), { code: 'ENOSPC' }));
  assert.match(text, /ENOSPC/);
  assert.doesNotMatch(text, /srv|storage|\.incoming/);
  assert.ok(describeError(new Error('x'.repeat(5000))).length < 400);
  assert.match(describeError(new Error('unsupported media type application/pdf')), /application\/pdf/); // not mistaken for a path
});
