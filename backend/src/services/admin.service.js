import { pool } from '../database/pool.js';
import { notFound, conflict, HttpError } from '../utils/http-error.js';
import { paginationMeta, escapeLike } from '../utils/validate.js';

const DAY_MS = 86_400_000;
const n = (v) => Number(v); // bigint columns arrive as strings
const publicUser = (r) => ({ id: r.id, name: r.name, username: r.username, role: r.role, isActive: r.is_active, createdAt: r.created_at, updatedAt: r.updated_at });

// ---------- Dashboard statistics ----------
// All figures come from the tables the student features already write (downloads, resource_views, user_sessions).
// analytics_events is intentionally unused: it would only duplicate these. Day boundaries are UTC.

export async function getOverview() {
  const { rows } = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM users) AS users_total,
      (SELECT COUNT(*) FROM users WHERE is_active) AS users_active,
      (SELECT COUNT(*) FROM users WHERE role = 'admin' AND is_active) AS admins,
      (SELECT COUNT(*) FROM users WHERE created_at >= now() - interval '7 days') AS new_users_7d,
      (SELECT COUNT(DISTINCT user_id) FROM user_sessions WHERE last_activity_at >= now() - interval '7 days') AS active_users_7d,
      (SELECT COUNT(*) FROM semesters) AS semesters,
      (SELECT COUNT(*) FROM subjects) AS subjects,
      (SELECT COUNT(*) FROM sections) AS sections,
      (SELECT COUNT(*) FROM resources) AS resources,
      (SELECT COALESCE(SUM(file_size), 0) FROM resources) AS storage_bytes,
      (SELECT COUNT(*) FROM downloads) AS downloads_total,
      (SELECT COUNT(*) FROM downloads WHERE created_at >= now() - interval '7 days') AS downloads_7d,
      (SELECT COUNT(*) FROM resource_views) AS views_total,
      (SELECT COUNT(*) FROM resource_views WHERE started_at >= now() - interval '7 days') AS views_7d,
      (SELECT COALESCE(SUM(duration_seconds), 0) FROM resource_views) AS reading_seconds`);
  const r = rows[0];
  return {
    users: { total: n(r.users_total), active: n(r.users_active), inactive: n(r.users_total) - n(r.users_active), admins: n(r.admins), newLast7Days: n(r.new_users_7d), activeLast7Days: n(r.active_users_7d) },
    content: { semesters: n(r.semesters), subjects: n(r.subjects), sections: n(r.sections), resources: n(r.resources), storageBytes: n(r.storage_bytes) },
    engagement: { downloads: n(r.downloads_total), downloadsLast7Days: n(r.downloads_7d), views: n(r.views_total), viewsLast7Days: n(r.views_7d), readingSeconds: n(r.reading_seconds) },
  };
}

// Fixed query fragments only; user input selects a key, it is never interpolated.
const METRICS = {
  downloads: { from: 'downloads', time: 'created_at', value: 'COUNT(*)' },
  views: { from: 'resource_views', time: 'started_at', value: 'COUNT(*)' },
  reading: { from: 'resource_views', time: 'started_at', value: 'SUM(duration_seconds)' },
};
export const TOP_METRICS = Object.keys(METRICS);
const PERIOD_DAYS = { week: 7, month: 30, all: null };
export const TOP_PERIODS = Object.keys(PERIOD_DAYS);

export async function getTopResources(metric, period, limit) {
  const m = METRICS[metric];
  const days = PERIOD_DAYS[period];
  const since = days ? new Date(Date.now() - days * DAY_MS) : null;
  const { rows } = await pool.query(
    `SELECT r.id, r.title, sec.name AS section, sub.name AS subject, sem.name AS semester, m.value
     FROM (SELECT resource_id, ${m.value}::bigint AS value FROM ${m.from}
           WHERE ($1::timestamptz IS NULL OR ${m.time} >= $1) GROUP BY resource_id) m
     JOIN resources r ON r.id = m.resource_id
     JOIN sections sec ON sec.id = r.section_id
     JOIN subjects sub ON sub.id = sec.subject_id
     JOIN semesters sem ON sem.id = sub.semester_id
     WHERE m.value > 0
     ORDER BY m.value DESC, r.title, r.id LIMIT $2`,
    [since, limit]);
  return { metric, period, resources: rows.map((r) => ({ id: r.id, title: r.title, section: r.section, subject: r.subject, semester: r.semester, value: n(r.value) })) };
}

// Per-day series, zero-filled so charts need no gap handling. `days` includes today (UTC).
export async function getActivity(days) {
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today.getTime() - (days - 1) * DAY_MS);
  const perDay = (table, time, value) =>
    pool.query(`SELECT to_char(${time} AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, ${value}::bigint AS v FROM ${table} WHERE ${time} >= $1 GROUP BY 1`, [start]);
  const [downloads, views, reading, newUsers, active] = await Promise.all([
    perDay('downloads', 'created_at', 'COUNT(*)'),
    perDay('resource_views', 'started_at', 'COUNT(*)'),
    perDay('resource_views', 'started_at', 'SUM(duration_seconds)'),
    perDay('users', 'created_at', 'COUNT(*)'),
    perDay('user_sessions', 'started_at', 'COUNT(DISTINCT user_id)'),
  ]);
  const index = (result) => new Map(result.rows.map((r) => [r.day, n(r.v)]));
  const maps = { downloads: index(downloads), views: index(views), readingSeconds: index(reading), newUsers: index(newUsers), activeUsers: index(active) };
  const series = [];
  for (let i = 0; i < days; i += 1) {
    const date = new Date(start.getTime() + i * DAY_MS).toISOString().slice(0, 10);
    series.push({ date, ...Object.fromEntries(Object.entries(maps).map(([k, m]) => [k, m.get(date) ?? 0])) });
  }
  return { days, series };
}

// ---------- User management ----------
// Never selects password_hash or recovery_code_hash.
const USER_COLUMNS = 'id, name, username, role, is_active, created_at, updated_at';

export async function listUsers({ q, role, active }, pg) {
  const like = q ? `%${escapeLike(q)}%` : null;
  const where = `WHERE ($1::text IS NULL OR username ILIKE $1 OR name ILIKE $1)
                   AND ($2::text IS NULL OR role = $2) AND ($3::boolean IS NULL OR is_active = $3)`;
  const filters = [like, role, active];
  const [rows, total] = await Promise.all([
    pool.query(`SELECT ${USER_COLUMNS} FROM users ${where} ORDER BY created_at DESC, id LIMIT $4 OFFSET $5`, [...filters, pg.limit, pg.offset]),
    pool.query(`SELECT COUNT(*)::int AS n FROM users ${where}`, filters),
  ]);
  return { users: rows.rows.map(publicUser), pagination: paginationMeta(pg, total.rows[0].n) };
}

// Applies a role and/or status change. Returns { user, changes } where changes lists what actually changed (for the audit log).
//
// Safety rules, all enforced inside one transaction serialised by an advisory lock:
//  - the acting admin is re-checked under the lock, so a request that was authorised just before the actor was
//    demoted or deactivated cannot still succeed;
//  - an admin cannot change their own role or status;
//  - therefore at least one other active admin (the actor) always exists, so the system can never lose its last admin.
// Deactivating a user also revokes all of their refresh tokens so they cannot start a new session.
export async function updateUser(actorId, targetId, { isActive, role }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['user-admin']);
    const actor = await client.query('SELECT role, is_active FROM users WHERE id = $1', [actorId]);
    if (!actor.rowCount || actor.rows[0].role !== 'admin' || !actor.rows[0].is_active) throw new HttpError(403, 'Insufficient permissions');

    const found = await client.query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1 FOR UPDATE`, [targetId]);
    if (!found.rowCount) throw notFound('User not found');
    const current = found.rows[0];
    const nextActive = isActive ?? current.is_active;
    const nextRole = role ?? current.role;

    const changes = [];
    if (nextActive !== current.is_active) changes.push({ field: 'isActive', from: current.is_active, to: nextActive });
    if (nextRole !== current.role) changes.push({ field: 'role', from: current.role, to: nextRole });
    if (!changes.length) { await client.query('COMMIT'); return { user: publicUser(current), changes }; }
    if (targetId === actorId) throw conflict('You cannot change your own role or status');

    const updated = await client.query(
      `UPDATE users SET is_active = $2, role = $3, updated_at = now() WHERE id = $1 RETURNING ${USER_COLUMNS}`,
      [targetId, nextActive, nextRole]);
    if (current.is_active && !nextActive) {
      await client.query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [targetId]);
    }
    await client.query('COMMIT');
    return { user: publicUser(updated.rows[0]), changes };
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch { /* connection already unusable */ }
    throw error;
  } finally {
    client.release();
  }
}
