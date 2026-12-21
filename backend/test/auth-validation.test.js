import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRegistration, validateLogin, validateRecovery } from '../src/validation/auth.validation.js';

test('registration validation accepts valid fields', () => {
  assert.equal(validateRegistration({ name: 'Sam Patel', username: 'sam_123', password: 'long-password-123', recoveryCode: 'my-recovery-code' }), null);
});

test('registration validation rejects weak passwords and invalid usernames', () => {
  assert.equal(typeof validateRegistration({ name: 'Sam', username: 'x!', password: 'short', recoveryCode: 'recovery-code' }), 'string');
});

test('login validation requires username and password', () => {
  assert.equal(typeof validateLogin({ username: 'sam' }), 'string');
  assert.equal(validateLogin({ username: 'sam', password: 'pw' }), null);
});

test('recovery validation requires a strong replacement password', () => {
  assert.equal(typeof validateRecovery({ username: 'sam', recoveryCode: 'recovery-code', newPassword: 'short' }), 'string');
  assert.equal(validateRecovery({ username: 'sam', recoveryCode: 'recovery-code', newPassword: 'long-password-123' }), null);
});
