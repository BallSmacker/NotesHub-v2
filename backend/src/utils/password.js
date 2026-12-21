import { hash, verify, Algorithm } from '@node-rs/argon2';

const HASH_OPTIONS = {
    algorithm: Algorithm.Argon2id,
};

export async function hashPassword(password) {
    if (typeof password !== 'string' || password.length === 0) {
        throw new Error('Password must be a non-empty string');
    }
    return hash(password, HASH_OPTIONS);
}

export async function verifyPassword(passwordHash, password) {
    if (
        typeof passwordHash !== 'string' ||
        typeof password !== 'string' ||
        !passwordHash.startsWith('$argon2id$')
    ) {
        return false;
    }
    try {
        return await verify(passwordHash, password);
    } catch {
        return false;
    }
}