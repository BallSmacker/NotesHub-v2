import { pool } from '../database/pool.js';
import { notFound, conflict } from '../utils/http-error.js';
import { paginationMeta } from '../utils/validate.js';

const MAX_PUSH_SUBSCRIPTIONS = 10;

const out = (r) => ({
  id: r.id, title: r.title, message: r.message, isRead: r.is_read, createdAt: r.created_at,
  resource: r.resource_id && r.resource_title ? { id: r.resource_id, title: r.resource_title } : null,
});

export async function listNotifications(userId, { unreadOnly }, pg) {
  const filter = unreadOnly ? 'AND n.is_read = false' : '';
  const [rows, total, unread] = await Promise.all([
    pool.query(`SELECT n.id, n.title, n.message, n.is_read, n.created_at, n.resource_id, r.title AS resource_title
                FROM notifications n LEFT JOIN resources r ON r.id = n.resource_id
                WHERE n.user_id = $1 ${filter} ORDER BY n.created_at DESC, n.id LIMIT $2 OFFSET $3`, [userId, pg.limit, pg.offset]),
    pool.query(`SELECT COUNT(*)::int AS n FROM notifications n WHERE n.user_id = $1 ${filter}`, [userId]),
    pool.query('SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND is_read = false', [userId]),
  ]);
  return { notifications: rows.rows.map(out), unreadCount: unread.rows[0].n, pagination: paginationMeta(pg, total.rows[0].n) };
}

export async function unreadCount(userId) {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND is_read = false', [userId]);
  return { unreadCount: rows[0].n };
}

export async function markRead(userId, id) {
  const { rowCount } = await pool.query('UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!rowCount) throw notFound('Notification not found');
}

export async function markAllRead(userId) {
  const { rowCount } = await pool.query('UPDATE notifications SET is_read = true WHERE user_id = $1 AND is_read = false', [userId]);
  return { updated: rowCount };
}

export async function deleteNotification(userId, id) {
  await pool.query('DELETE FROM notifications WHERE id = $1 AND user_id = $2', [id, userId]);
}

// Admin broadcast to every active account (one INSERT ... SELECT, atomic).
export async function broadcast({ title, message, resourceId }) {
  if (resourceId && !(await pool.query('SELECT 1 FROM resources WHERE id = $1', [resourceId])).rowCount) throw notFound('Resource not found');
  const { rowCount } = await pool.query(
    'INSERT INTO notifications (user_id, title, message, resource_id) SELECT id, $1, $2, $3 FROM users WHERE is_active = true',
    [title, message, resourceId]);
  return { recipients: rowCount };
}

// ---------- Push subscriptions (storage only; no push is sent yet) ----------
const subOut = (r) => ({ id: r.id, provider: r.provider, deviceName: r.device_name, createdAt: r.created_at });

export async function savePushSubscription(userId, { provider, token, deviceName }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`push:${userId}`]);
    const existing = await client.query('SELECT id FROM push_subscriptions WHERE user_id = $1 AND provider = $2 AND md5(token) = md5($3)', [userId, provider, token]);
    if (!existing.rowCount) {
      const count = await client.query('SELECT COUNT(*)::int AS n FROM push_subscriptions WHERE user_id = $1', [userId]);
      if (count.rows[0].n >= MAX_PUSH_SUBSCRIPTIONS) throw conflict(`Maximum of ${MAX_PUSH_SUBSCRIPTIONS} devices reached. Remove one first.`);
    }
    const { rows } = await client.query(
      `INSERT INTO push_subscriptions (user_id, provider, token, device_name) VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, provider, md5(token)) DO UPDATE
         SET device_name = COALESCE(EXCLUDED.device_name, push_subscriptions.device_name), last_used_at = now()
       RETURNING id, provider, device_name, created_at`, [userId, provider, token, deviceName]);
    await client.query('COMMIT');
    return { created: !existing.rowCount, subscription: subOut(rows[0]) };
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch { /* ignore */ }
    throw e;
  } finally { client.release(); }
}

// The token itself is never returned to clients.
export async function listPushSubscriptions(userId) {
  const { rows } = await pool.query('SELECT id, provider, device_name, created_at FROM push_subscriptions WHERE user_id = $1 ORDER BY created_at DESC', [userId]);
  return rows.map(subOut);
}

export async function deletePushSubscription(userId, id) {
  await pool.query('DELETE FROM push_subscriptions WHERE id = $1 AND user_id = $2', [id, userId]);
}
