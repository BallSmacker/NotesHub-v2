import argon2 from 'argon2';

const HASH_OPTIONS = {
    type: argon2.argon2id,
};

export async function hashPassword(password) {
    if (typeof password !== 'string' || password.length === 0) {
        throw new Error('Password must be a non-empty string');
    }
    return argon2.hash(password, HASH_OPTIONS);
}

export async function verifyPassword(hash, password) {
    if (
        typeof hash !== 'string' ||
        typeof password !== 'string' ||
        !hash.startsWith('$argon2id$')        
    ) {
        return false;
    }
    try {
        return await argon2.verify(hash, password);
    } catch {
        return false;
    }
}