import { pool } from '../database/pool.js';
import { notFound, conflict } from '../utils/http-error.js';
import { paginationMeta } from '../utils/validate.js';
import { RESOURCE_COLUMNS, RESOURCE_JOINS, mapResource } from './resource.service.js';

const MAX_VIEW_SECONDS = 4 * 60 * 60;   // hard cap per view row
const VIEW_REUSE_MINUTES = 30;          // a repeat "start" inside this window reuses the existing view
const SESSION_IDLE_MINUTES = 30;        // sessions idle longer than this are closed
const GRACE_SECONDS = 5;                // tolerance for client/server timing jitter

async function inTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch { /* ignore */ }
    throw e;
  } finally { client.release(); }
}

// Serialises concurrent identical requests (e.g. React StrictMode double effects) per key.
const advisoryLock = (client, key) => client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [key]);

// ---------- Bookmarks ----------
export async function addBookmark(userId, resourceId) {
  try {
    const inserted = await pool.query(
      `INSERT INTO bookmarks (user_id, resource_id) VALUES ($1, $2)
       ON CONFLICT (user_id, resource_id) DO NOTHING RETURNING created_at`, [userId, resourceId]);
    if (inserted.rowCount) return { created: true, bookmark: { resourceId, createdAt: inserted.rows[0].created_at } };
    const existing = await pool.query('SELECT created_at FROM bookmarks WHERE user_id = $1 AND resource_id = $2', [userId, resourceId]);
    return { created: false, bookmark: { resourceId, createdAt: existing.rows[0]?.created_at ?? null } };
  } catch (e) {
    if (e.code === '23503') throw notFound('Resource not found');
    throw e;
  }
}

export async function removeBookmark(userId, resourceId) {
  await pool.query('DELETE FROM bookmarks WHERE user_id = $1 AND resource_id = $2', [userId, resourceId]);
}

export async function listBookmarks(userId, pg) {
  const [rows, total] = await Promise.all([
    pool.query(`SELECT ${RESOURCE_COLUMNS}, b.created_at AS bookmarked_at ${RESOURCE_JOINS}
                JOIN bookmarks b ON b.resource_id = r.id WHERE b.user_id = $1
                ORDER BY b.created_at DESC, r.id LIMIT $2 OFFSET $3`, [userId, pg.limit, pg.offset]),
    pool.query('SELECT COUNT(*)::int AS n FROM bookmarks WHERE user_id = $1', [userId]),
  ]);
  return {
    bookmarks: rows.rows.map((r) => ({ ...mapResource(r), bookmarkedAt: r.bookmarked_at })),
    pagination: paginationMeta(pg, total.rows[0].n),
  };
}

// ---------- Downloads ----------
// Called by the file-delivery layer. Repeats within 60s are not double counted.
export async function recordDownload(userId, resourceId) {
  await pool.query(
    `INSERT INTO downloads (user_id, resource_id)
     SELECT $1, $2 WHERE NOT EXISTS (
       SELECT 1 FROM downloads WHERE user_id = $1 AND resource_id = $2 AND created_at > now() - interval '60 seconds')`,
    [userId, resourceId]);
}

export async function listDownloads(userId, pg) {
  const [rows, total] = await Promise.all([
    pool.query(`SELECT ${RESOURCE_COLUMNS}, d.created_at AS downloaded_at ${RESOURCE_JOINS}
                JOIN downloads d ON d.resource_id = r.id WHERE d.user_id = $1
                ORDER BY d.created_at DESC, d.id LIMIT $2 OFFSET $3`, [userId, pg.limit, pg.offset]),
    pool.query('SELECT COUNT(*)::int AS n FROM downloads WHERE user_id = $1', [userId]),
  ]);
  return {
    downloads: rows.rows.map((r) => ({ ...mapResource(r), downloadedAt: r.downloaded_at })),
    pagination: paginationMeta(pg, total.rows[0].n),
  };
}

// ---------- Resource views ----------
const viewOut = (r) => ({ id: r.id, resourceId: r.resource_id, startedAt: r.started_at, durationSeconds: r.duration_seconds });

export async function startView(userId, resourceId) {
  return inTransaction(async (client) => {
    if (!(await client.query('SELECT 1 FROM resources WHERE id = $1', [resourceId])).rowCount) throw notFound('Resource not found');
    await advisoryLock(client, `view:${userId}:${resourceId}`);
    const recent = await client.query(
      `SELECT id, resource_id, started_at, duration_seconds FROM resource_views
       WHERE user_id = $1 AND resource_id = $2 AND started_at > now() - make_interval(mins => $3)
       ORDER BY started_at DESC LIMIT 1`, [userId, resourceId, VIEW_REUSE_MINUTES]);
    if (recent.rowCount) return { created: false, view: viewOut(recent.rows[0]) };
    const inserted = await client.query(
      `INSERT INTO resource_views (user_id, resource_id, started_at) VALUES ($1, $2, now())
       RETURNING id, resource_id, started_at, duration_seconds`, [userId, resourceId]);
    return { created: true, view: viewOut(inserted.rows[0]) };
  });
}

// Duration only ever grows, never exceeds wall-clock time since the server recorded the start, and is capped.
export async function updateViewDuration(userId, viewId, seconds) {
  const { rows } = await pool.query(
    `UPDATE resource_views SET duration_seconds = GREATEST(duration_seconds,
        LEAST($3::int, $4::int, FLOOR(EXTRACT(EPOCH FROM (now() - started_at)))::int + $5::int))
     WHERE id = $1 AND user_id = $2 RETURNING id, resource_id, started_at, duration_seconds`,
    [viewId, userId, seconds, MAX_VIEW_SECONDS, GRACE_SECONDS]);
  if (!rows.length) throw notFound('View not found');
  return viewOut(rows[0]);
}

export async function listViews(userId, pg) {
  const [rows, total] = await Promise.all([
    pool.query(`SELECT ${RESOURCE_COLUMNS}, v.started_at AS viewed_at, v.duration_seconds ${RESOURCE_JOINS}
                JOIN resource_views v ON v.resource_id = r.id WHERE v.user_id = $1
                ORDER BY v.started_at DESC, v.id LIMIT $2 OFFSET $3`, [userId, pg.limit, pg.offset]),
    pool.query('SELECT COUNT(*)::int AS n FROM resource_views WHERE user_id = $1', [userId]),
  ]);
  return {
    views: rows.rows.map((r) => ({ ...mapResource(r), viewedAt: r.viewed_at, durationSeconds: r.duration_seconds })),
    pagination: paginationMeta(pg, total.rows[0].n),
  };
}

// ---------- User sessions ----------
const sessionOut = (r) => ({ id: r.id, startedAt: r.started_at, lastActivityAt: r.last_activity_at, endedAt: r.ended_at, activeSeconds: r.active_seconds });
const SESSION_COLS = 'id, started_at, last_activity_at, ended_at, active_seconds';

export async function startSession(userId) {
  return inTransaction(async (client) => {
    await advisoryLock(client, `session:${userId}`);
    await client.query(
      `UPDATE user_sessions SET ended_at = last_activity_at
       WHERE user_id = $1 AND ended_at IS NULL AND last_activity_at < now() - make_interval(mins => $2)`,
      [userId, SESSION_IDLE_MINUTES]);
    const open = await client.query(
      `SELECT ${SESSION_COLS} FROM user_sessions WHERE user_id = $1 AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1`, [userId]);
    if (open.rowCount) return { created: false, session: sessionOut(open.rows[0]) };
    const inserted = await client.query(
      `INSERT INTO user_sessions (user_id, started_at, last_activity_at) VALUES ($1, now(), now()) RETURNING ${SESSION_COLS}`, [userId]);
    return { created: true, session: sessionOut(inserted.rows[0]) };
  });
}

export async function heartbeatSession(userId, sessionId, activeSeconds) {
  const { rows } = await pool.query(
    `UPDATE user_sessions SET last_activity_at = now(),
        active_seconds = GREATEST(active_seconds, LEAST($3::int, FLOOR(EXTRACT(EPOCH FROM (now() - started_at)))::int + $4::int))
     WHERE id = $1 AND user_id = $2 AND ended_at IS NULL RETURNING ${SESSION_COLS}`,
    [sessionId, userId, activeSeconds, GRACE_SECONDS]);
  if (!rows.length) throw notFound('Active session not found');
  return sessionOut(rows[0]);
}

export async function endSession(userId, sessionId) {
  const { rows } = await pool.query(
    `UPDATE user_sessions SET ended_at = COALESCE(ended_at, now()), last_activity_at = CASE WHEN ended_at IS NULL THEN now() ELSE last_activity_at END
     WHERE id = $1 AND user_id = $2 RETURNING ${SESSION_COLS}`, [sessionId, userId]);
  if (!rows.length) throw notFound('Session not found');
  return sessionOut(rows[0]);
}

// ---------- Leaderboard + preferences ----------
const PERIOD_DAYS = { week: 7, month: 30, all: null };
export const LEADERBOARD_PERIODS = Object.keys(PERIOD_DAYS);

// Ranks by total reading time (resource_views.duration_seconds). Opted-out and inactive users are excluded entirely.
const RANKED_CTE = `WITH totals AS (
    SELECT u.id, u.username, SUM(rv.duration_seconds)::int AS seconds, COUNT(DISTINCT rv.resource_id)::int AS resources
    FROM users u JOIN resource_views rv ON rv.user_id = u.id
    WHERE u.is_active AND NOT u.leaderboard_opt_out AND ($1::timestamptz IS NULL OR rv.started_at >= $1)
    GROUP BY u.id, u.username HAVING SUM(rv.duration_seconds) > 0),
  ranked AS (SELECT *, RANK() OVER (ORDER BY seconds DESC)::int AS rank FROM totals)`;

export async function getLeaderboard(userId, period, limit) {
  const days = PERIOD_DAYS[period];
  const since = days ? new Date(Date.now() - days * 86400000) : null;
  const [top, me, pref] = await Promise.all([
    pool.query(`${RANKED_CTE} SELECT id, username, seconds, resources, rank FROM ranked ORDER BY rank, username LIMIT $2`, [since, limit]),
    pool.query(`${RANKED_CTE} SELECT seconds, resources, rank FROM ranked WHERE id = $2`, [since, userId]),
    pool.query('SELECT leaderboard_opt_out FROM users WHERE id = $1', [userId]),
  ]);
  const optedOut = pref.rows[0]?.leaderboard_opt_out ?? false;
  return {
    period,
    entries: top.rows.map((r) => ({ rank: r.rank, username: r.username, studySeconds: r.seconds, resourcesStudied: r.resources, isCurrentUser: r.id === userId })),
    currentUser: {
      optedOut,
      rank: optedOut || !me.rowCount ? null : me.rows[0].rank,
      studySeconds: optedOut || !me.rowCount ? 0 : me.rows[0].seconds,
    },
  };
}

export async function getPreferences(userId) {
  const { rows } = await pool.query('SELECT leaderboard_opt_out FROM users WHERE id = $1 AND is_active = true', [userId]);
  if (!rows.length) throw conflict('Account unavailable');
  return { leaderboardOptOut: rows[0].leaderboard_opt_out };
}

export async function setLeaderboardOptOut(userId, optOut) {
  const { rows } = await pool.query(
    'UPDATE users SET leaderboard_opt_out = $2, updated_at = now() WHERE id = $1 AND is_active = true RETURNING leaderboard_opt_out', [userId, optOut]);
  if (!rows.length) throw conflict('Account unavailable');
  return { leaderboardOptOut: rows[0].leaderboard_opt_out };
}
