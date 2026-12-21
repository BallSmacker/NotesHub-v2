import test from 'node:test';
import assert from 'node:assert/strict';
import { authenticate } from '../src/middleware/auth.middleware.js';
import { authorize } from '../src/middleware/authorize.middleware.js';

function mockResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('authentication rejects a missing bearer token', async () => {
  const req = { get: () => undefined };
  const res = mockResponse();
  let nextCalled = false;

  await authenticate(req, res, () => { nextCalled = true; });

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.error, 'Authentication required');
  assert.equal(nextCalled, false);
});

test('authentication rejects an invalid bearer token', async () => {
  const req = { get: () => 'Bearer invalid-token' };
  const res = mockResponse();
  let nextCalled = false;

  await authenticate(req, res, () => { nextCalled = true; });

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.error, 'Invalid or expired access token');
  assert.equal(nextCalled, false);
});

test('authorization rejects requests without authenticated identity', () => {
  const req = {};
  const res = mockResponse();
  let nextCalled = false;

  authorize('admin')(req, res, () => { nextCalled = true; });

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.error, 'Authentication required');
  assert.equal(nextCalled, false);
});

test('authorization rejects a user accessing an admin-only route', () => {
  const req = { auth: { id: 'test-user', role: 'user' } };
  const res = mockResponse();
  let nextCalled = false;

  authorize('admin')(req, res, () => { nextCalled = true; });

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.error, 'Insufficient permissions');
  assert.equal(nextCalled, false);
});

test('authorization allows an admin on an admin-only route', () => {
  const req = { auth: { id: 'test-admin', role: 'admin' } };
  const res = mockResponse();
  let nextCalled = false;

  authorize('admin')(req, res, () => { nextCalled = true; });

  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, 200);
});
