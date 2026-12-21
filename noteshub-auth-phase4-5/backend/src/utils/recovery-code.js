import argon2 from 'argon2';

export async function hashRecoveryCode(code) {
  if (typeof code !== 'string' || code.length < 8 || code.length > 128) {
    throw new Error('Recovery code must be between 8 and 128 characters');
  }
  return argon2.hash(code, { type: argon2.argon2id });
}

export async function verifyRecoveryCode(hash, code) {
  if (typeof hash !== 'string' || typeof code !== 'string') return false;
  try {
    return await argon2.verify(hash, code);
  } catch {
    return false;
  }
}
