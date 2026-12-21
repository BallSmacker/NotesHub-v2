import { hash, verify, Algorithm } from '@node-rs/argon2';

export async function hashRecoveryCode(code) {
  if (typeof code !== 'string' || code.length < 8 || code.length > 128) {
    throw new Error('Recovery code must be between 8 and 128 characters');
  }
  return hash(code, { algorithm: Algorithm.Argon2id });
}

export async function verifyRecoveryCode(codeHash, code) {
  if (typeof codeHash !== 'string' || typeof code !== 'string') return false;
  try {
    return await verify(codeHash, code);
  } catch {
    return false;
  }
}
