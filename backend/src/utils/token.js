import { randomBytes, createHash } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { env } from '../config/env.js';

const accessKey = new TextEncoder().encode(env.jwtAccessSecret);

export async function createAccessToken(user) {
  return new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(user.id)
    .setIssuedAt()
    .setIssuer('noteshub-v2')
    .setAudience('noteshub-v2-api')
    .setExpirationTime(env.accessTokenTtl)
    .sign(accessKey);
}

export async function verifyAccessToken(token) {
  const { payload } = await jwtVerify(token, accessKey, {
    issuer: 'noteshub-v2',
    audience: 'noteshub-v2-api',
    algorithms: ['HS256'],
  });
  if (!payload.sub || !['user', 'admin'].includes(payload.role)) throw new Error('Invalid access token claims');
  return { id: payload.sub, role: payload.role };
}

export function createRefreshToken() {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}
