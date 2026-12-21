import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';

export const storageRoot = env.storageDir;
export const incomingDir = path.join(storageRoot, '.incoming');
// Only server-generated keys are ever valid: <uuid>.pdf
const KEY_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/;

export async function ensureStorage() {
  await fs.mkdir(incomingDir, { recursive: true });
}

// Resolve a stored key to an absolute path, refusing anything that is not a plain server-generated key.
export function resolveStoragePath(key) {
  if (typeof key !== 'string' || !KEY_RE.test(key)) return null;
  const full = path.join(storageRoot, key);
  return full.startsWith(storageRoot + path.sep) ? full : null;
}

export async function safeUnlink(fullPath) {
  if (!fullPath) return;
  try { await fs.unlink(fullPath); } catch (e) { if (e.code !== 'ENOENT') console.error('Storage cleanup failed:', e.code || 'unknown'); }
}

export async function removeStored(key) {
  await safeUnlink(resolveStoragePath(key));
}

// Atomically move a validated temp upload into private storage under a new server-generated key.
export async function commitUpload(tempPath, key) {
  const dest = resolveStoragePath(key);
  if (!dest) throw new Error('Invalid storage key');
  await fs.rename(tempPath, dest);
  return dest;
}

export function sanitizeFilename(name) {
  const base = String(name || 'document.pdf').split(/[\\/]/).pop();
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001F\u007F"<>|:*?]/g, '_').trim().slice(0, 150);
  const withExt = /\.pdf$/i.test(cleaned) ? cleaned : `${cleaned || 'document'}.pdf`;
  return withExt.length > 4 ? withExt : 'document.pdf';
}

// Content-Disposition with an ASCII fallback and an RFC 5987 UTF-8 filename.
export function contentDisposition(type, filename) {
  const fallback = filename.replace(/[^\x20-\x7e]/g, '_').replace(/[\\"]/g, '_');
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${type}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}
