import { badRequest } from './http-error.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v) => typeof v === 'string' && UUID_RE.test(v);

export function requireUuid(value, label = 'id') {
  if (!isUuid(value)) throw badRequest(`Invalid ${label}`);
  return value.toLowerCase();
}

export function parseInteger(value, label, { min, max }) {
  if (typeof value !== 'string' && typeof value !== 'number') throw badRequest(`${label} must be an integer`);
  const n = typeof value === 'number' ? value : (/^-?\d{1,9}$/.test(value) ? Number(value) : NaN);
  if (!Number.isInteger(n) || n < min || n > max) throw badRequest(`${label} must be an integer between ${min} and ${max}`);
  return n;
}

export function parsePagination(query, { defaultLimit = 20, maxLimit = 50 } = {}) {
  const page = query.page === undefined ? 1 : parseInteger(query.page, 'page', { min: 1, max: 100000 });
  const limit = query.limit === undefined ? defaultLimit : parseInteger(query.limit, 'limit', { min: 1, max: maxLimit });
  return { page, limit, offset: (page - 1) * limit };
}

export const paginationMeta = ({ page, limit }, total) => ({ page, limit, total, totalPages: Math.ceil(total / limit) });

// Trimmed text with length bounds. Rejects control characters.
export function cleanText(value, label, { min = 1, max, optional = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (optional) return null;
    throw badRequest(`${label} is required`);
  }
  if (typeof value !== 'string') throw badRequest(`${label} must be text`);
  const text = value.trim();
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text)) throw badRequest(`${label} contains invalid characters`);
  if (text.length < min || text.length > max) throw badRequest(`${label} must be ${min}–${max} characters`);
  return text;
}

export const parseOrder = (value, label = 'displayOrder') => parseInteger(value, label, { min: 0, max: 100000 });

// Escape LIKE wildcards so user input is matched literally.
export const escapeLike = (s) => s.replace(/[\\%_]/g, '\\$&');
