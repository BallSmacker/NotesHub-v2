import { randomUUID } from 'node:crypto';
import { pool } from '../database/pool.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { hashRecoveryCode, verifyRecoveryCode } from '../utils/recovery-code.js';
import { createAccessToken, createRefreshToken, hashToken } from '../utils/token.js';
import { env } from '../config/env.js';

const refreshExpiry = () => new Date(Date.now() + env.refreshTokenDays * 24 * 60 * 60 * 1000);
const publicUser = (row) => ({ id: row.id, name: row.name, username: row.username, role: row.role });

async function issueSession(client, user) {
  const refreshToken = createRefreshToken();
  await client.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [user.id, hashToken(refreshToken), refreshExpiry()],
  );
  return { accessToken: await createAccessToken(user), refreshToken, user: publicUser(user) };
}

export async function register({ name, username, password, recoveryCode }) {
  if (pool.isMock) {
    throw Object.assign(new Error('Database is not connected'), { status: 503 });
  }
  const normalizedUsername = username.trim().toLowerCase();
  const passwordHash = await hashPassword(password);
  const recoveryCodeHash = await hashRecoveryCode(recoveryCode);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const inserted = await client.query(
      `INSERT INTO users (name, username, password_hash, role, recovery_code_hash)
       VALUES ($1, $2, $3, 'user', $4)
       RETURNING id, name, username, role`,
      [name.trim(), normalizedUsername, passwordHash, recoveryCodeHash],
    );
    const session = await issueSession(client, inserted.rows[0]);
    await client.query('COMMIT');
    return session;
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') throw Object.assign(new Error('Username is unavailable'), { status: 409 });
    throw error;
  } finally {
    client.release();
  }
}

export async function login({ username, password }) {
  const result = await pool.query(
    `SELECT id, name, username, role, password_hash, is_active FROM users WHERE username = $1`,
    [username.trim().toLowerCase()],
  );
  const user = result.rows[0];
  if (!user || !user.is_active || !(await verifyPassword(user.password_hash, password))) {
    throw Object.assign(new Error('Invalid username or password'), { status: 401 });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const session = await issueSession(client, user);
    await client.query('COMMIT');
    return session;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function refreshSession(rawToken) {
  if (typeof rawToken !== 'string' || rawToken.length < 40 || rawToken.length > 100) {
    throw Object.assign(new Error('Refresh session is invalid or expired'), { status: 401 });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query(
      `SELECT rt.id AS token_id, rt.user_id, rt.expires_at, rt.revoked_at,
              u.id, u.name, u.username, u.role, u.is_active
       FROM refresh_tokens rt JOIN users u ON u.id = rt.user_id
       WHERE rt.token_hash = $1 FOR UPDATE OF rt`,
      [hashToken(rawToken)],
    );
    const row = found.rows[0];
    if (!row) throw Object.assign(new Error('Refresh session is invalid or expired'), { status: 401 });
    if (row.revoked_at) {
      await client.query('UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, now()) WHERE user_id = $1 AND revoked_at IS NULL', [row.user_id]);
      await client.query('COMMIT');
      throw Object.assign(new Error('Refresh session is invalid or expired'), { status: 401 });
    }
    if (new Date(row.expires_at) <= new Date() || !row.is_active) {
      await client.query('UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL', [row.token_id]);
      await client.query('COMMIT');
      throw Object.assign(new Error('Refresh session is invalid or expired'), { status: 401 });
    }
    const user = { id: row.user_id, name: row.name, username: row.username, role: row.role };
    const next = await issueSession(client, user);
    await client.query('UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1', [row.token_id]);
    await client.query('COMMIT');
    return next;
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch {}
    throw error;
  } finally {
    client.release();
  }
}

export async function logout(rawToken) {
  if (typeof rawToken !== 'string') return;
  await pool.query('UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL', [hashToken(rawToken)]);
}

export async function recoverAccount({ username, recoveryCode, newPassword }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `SELECT id, recovery_code_hash FROM users WHERE username = $1 AND is_active = true FOR UPDATE`,
      [username.trim().toLowerCase()],
    );
    const user = result.rows[0];
    if (!user || !(await verifyRecoveryCode(user.recovery_code_hash, recoveryCode))) {
      await client.query('ROLLBACK');
      throw Object.assign(new Error('Invalid recovery details'), { status: 400 });
    }
    const passwordHash = await hashPassword(newPassword);
    await client.query('UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2', [passwordHash, user.id]);
    await client.query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [user.id]);
    await client.query('COMMIT');
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch {}
    throw error;
  } finally {
    client.release();
  }
}
