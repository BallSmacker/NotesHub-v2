import { badRequest } from '../utils/http-error.js';
import { requireUuid, parsePagination, cleanText } from '../utils/validate.js';
import * as svc from '../services/notification.service.js';
import { logAudit } from '../services/audit.service.js';

const uid = (req) => req.auth.id;
const body = (req) => (req.body && typeof req.body === 'object' ? req.body : {});
const PROVIDERS = ['webpush', 'fcm'];

export async function list(req, res) {
  const u = req.query.unread;
  if (u !== undefined && u !== 'true' && u !== 'false') throw badRequest('unread must be true or false');
  res.json(await svc.listNotifications(uid(req), { unreadOnly: u === 'true' }, parsePagination(req.query)));
}
export const count = async (req, res) => res.json(await svc.unreadCount(uid(req)));
export async function read(req, res) { await svc.markRead(uid(req), requireUuid(req.params.id, 'notification id')); res.status(204).end(); }
export const readAll = async (req, res) => res.json(await svc.markAllRead(uid(req)));
export async function remove(req, res) { await svc.deleteNotification(uid(req), requireUuid(req.params.id, 'notification id')); res.status(204).end(); }

export async function adminBroadcast(req, res) {
  const b = body(req);
  const title = cleanText(b.title, 'Title', { min: 1, max: 255 });
  const message = cleanText(b.message, 'Message', { min: 1, max: 2000 });
  const resourceId = b.resourceId === undefined || b.resourceId === null ? null : requireUuid(b.resourceId, 'resource id');
  const result = await svc.broadcast({ title, message, resourceId });
  await logAudit(uid(req), 'notification.broadcast', 'notification', null, { title, resourceId, recipients: result.recipients });
  res.status(201).json(result);
}

export async function savePush(req, res) {
  const b = body(req);
  if (!PROVIDERS.includes(b.provider)) throw badRequest(`provider must be one of: ${PROVIDERS.join(', ')}`);
  const token = cleanText(b.token, 'Token', { min: 10, max: 4096 });
  const deviceName = cleanText(b.deviceName, 'Device name', { max: 255, optional: true });
  const { created, subscription } = await svc.savePushSubscription(uid(req), { provider: b.provider, token, deviceName });
  res.status(created ? 201 : 200).json({ subscription });
}
export async function listPush(req, res) { res.json({ subscriptions: await svc.listPushSubscriptions(uid(req)) }); }
export async function removePush(req, res) { await svc.deletePushSubscription(uid(req), requireUuid(req.params.id, 'subscription id')); res.status(204).end(); }
