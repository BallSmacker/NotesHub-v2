import { badRequest } from '../utils/http-error.js';
import { requireUuid, cleanText, parsePagination, parseInteger } from '../utils/validate.js';
import * as admin from '../services/admin.service.js';
import { logAudit } from '../services/audit.service.js';

const body = (req) => (req.body && typeof req.body === 'object' ? req.body : {});

function oneOf(value, allowed, label, fallback) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !allowed.includes(value)) throw badRequest(`${label} must be one of: ${allowed.join(', ')}`);
  return value;
}

export async function overview(_req, res) {
  res.json(await admin.getOverview());
}

export async function topResources(req, res) {
  const metric = oneOf(req.query.metric, admin.TOP_METRICS, 'metric', 'downloads');
  const period = oneOf(req.query.period, admin.TOP_PERIODS, 'period', 'month');
  const { limit } = parsePagination({ limit: req.query.limit }, { defaultLimit: 10, maxLimit: 50 });
  res.json(await admin.getTopResources(metric, period, limit));
}

export async function activity(req, res) {
  const days = req.query.days === undefined ? 30 : parseInteger(req.query.days, 'days', { min: 1, max: 90 });
  res.json(await admin.getActivity(days));
}

export async function listUsers(req, res) {
  const status = oneOf(req.query.status, ['active', 'inactive'], 'status', undefined);
  const filters = {
    q: req.query.q === undefined ? null : cleanText(req.query.q, 'Search query', { min: 1, max: 100, optional: true }),
    role: oneOf(req.query.role, ['user', 'admin'], 'role', null),
    active: status === undefined ? null : status === 'active',
  };
  res.json(await admin.listUsers(filters, parsePagination(req.query)));
}

export async function updateUser(req, res) {
  const id = requireUuid(req.params.id, 'user id');
  const b = body(req);
  if (b.isActive !== undefined && typeof b.isActive !== 'boolean') throw badRequest('isActive must be true or false');
  if (b.role !== undefined && !['user', 'admin'].includes(b.role)) throw badRequest('role must be one of: user, admin');
  if (b.isActive === undefined && b.role === undefined) throw badRequest('Nothing to update');

  const { user, changes } = await admin.updateUser(req.auth.id, id, { isActive: b.isActive, role: b.role });
  for (const change of changes) {
    const action = change.field === 'role' ? 'user.role_change' : change.to ? 'user.activate' : 'user.deactivate';
    await logAudit(req.auth.id, action, 'user', id, change.field === 'role' ? { username: user.username, from: change.from, to: change.to } : { username: user.username });
  }
  res.json({ user });
}
