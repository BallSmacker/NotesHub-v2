import test from 'node:test';
import assert from 'node:assert/strict';
import {
    hashPassword,
    verifyPassword,
} from '../src/utils/password.js';

test('hashes passwords without storing plaintext', async () => {
    const password = 'TestPassword-123!';
    const hash = await hashPassword(password);

    assert.notEqual(hash, password);
    assert.match(hash, /^\$argon2id\$/);
});

test('accepts the correct password', async () => {
    const hash = await hashPassword('TestPassword-123!');

    assert.equal(
        await verifyPassword(hash, 'TestPassword-123!'),
        true
    );
});

test('rejects an incorrect password', async () => {
    const hash = await hashPassword('TestPassword-123!');

    assert.equal(
        await verifyPassword(hash, 'WrongPassword0123!'),
        false
    );
});
test('uses a different salt for each hash', async () => {
    const password = 'TestPassword-123!';
    const firstHash = await hashPassword(password);
    const secondHash = await hashPassword(password);

    assert.notEqual(firstHash, secondHash); 
});

test('rejects invalid input', async () => {
    assert.equal(await verifyPassword('invalid-hash', 'password'), false);
    await assert.rejects(hashPassword(''));
});