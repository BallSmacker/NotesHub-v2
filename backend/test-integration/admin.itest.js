import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { start, stop, api, makeUser, seedHierarchy, uploadPdf, uploadForm, pool, storageDir } from './helpers.js';

const DAY = 86_400_000;
const ago = (ms) => new Date(Date.now() - ms);
let admin; let alice; let bob; let carol; let r1; let r2;

before(async () => {
  await start();
  admin = await makeUser('admin'); alice = await makeUser('user', 'alice'); bob = await makeUser('user', 'bob'); carol = await makeUser('user', 'carol');
  const ids = await seedHierarchy(admin);
  r1 = (await uploadPdf(admin, ids.sectionId, { title: 'Resource One' })).data.resource.id;
  r2 = (await uploadPdf(admin, ids.sectionId, { title: 'Resource Two' })).data.resource.id;
});
after(stop);

const ROUTES = [['GET', '/admin/stats/overview'], ['GET', '/admin/stats/top-resources'], ['GET', '/admin/stats/activity'], ['GET', '/admin/users'], ['PATCH', `/admin/users/${'0'.repeat(8)}-0000-4000-8000-${'0'.repeat(12)}`]];

test('every dashboard and user-management route is admin-only, and admin responses are never cached', async () => {
  for (const [m, p] of ROUTES) {
    assert.equal((await api(m, p)).status, 401, `${m} ${p} without token`);
    assert.equal((await api(m, p, { token: alice.token, json: m === 'PATCH' ? { role: 'admin' } : undefined })).status, 403, `${m} ${p} as user`);
  }
  assert.equal((await api('GET', '/admin/users', { token: admin.token })).headers.get('cache-control'), 'no-store');
});

test('every response carries a unique server-generated request id', async () => {
  const a = await api('GET', '/health'); const b = await api('GET', '/health');
  assert.match(a.headers.get('x-request-id'), /^[0-9a-f-]{36}$/);
  assert.notEqual(a.headers.get('x-request-id'), b.headers.get('x-request-id'));
});

// ---------- Phase 11: the database decides whether a valid token may still act ----------
test('deactivating a user locks them out immediately, revokes their sessions, and reactivation restores access', async () => {
  assert.equal((await api('GET', '/me/bookmarks', { token: carol.token })).status, 200);
  await pool.query(`INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, md5(random()::text), now() + interval '1 day')`, [carol.id]);

  const off = await api('PATCH', `/admin/users/${carol.id}`, { token: admin.token, json: { isActive: false } });
  assert.equal(off.status, 200);
  assert.equal(off.data.user.isActive, false);

  // The same, still-unexpired access token no longer works anywhere.
  for (const route of ['/me/bookmarks', '/auth/me', '/leaderboard']) {
    const r = await api('GET', route, { token: carol.token });
    assert.equal(r.status, 401, route);
    assert.equal(r.data.error, 'Account unavailable');
  }
  assert.equal((await pool.query('SELECT COUNT(*)::int AS n FROM refresh_tokens WHERE user_id = $1 AND revoked_at IS NULL', [carol.id])).rows[0].n, 0);

  const on = await api('PATCH', `/admin/users/${carol.id}`, { token: admin.token, json: { isActive: true } });
  assert.equal(on.data.user.isActive, true);
  assert.equal((await api('GET', '/me/bookmarks', { token: carol.token })).status, 200);
});

test('role changes take effect on the very next request, without a new token', async () => {
  assert.equal((await api('GET', '/admin/access-check', { token: bob.token })).status, 403);
  assert.equal((await api('PATCH', `/admin/users/${bob.id}`, { token: admin.token, json: { role: 'admin' } })).status, 200);
  assert.equal((await api('GET', '/admin/access-check', { token: bob.token })).status, 200); // token was minted as "user"
  assert.equal((await api('PATCH', `/admin/users/${bob.id}`, { token: admin.token, json: { role: 'user' } })).status, 200);
  assert.equal((await api('GET', '/admin/access-check', { token: bob.token })).status, 403);

  // A token that still claims "admin" cannot outlive a demotion either.
  const old = await makeUser('admin', 'old_admin');
  await api('PATCH', `/admin/users/${old.id}`, { token: admin.token, json: { role: 'user' } });
  assert.equal((await api('GET', '/admin/access-check', { token: old.token })).status, 403);
});

test('storage failures answer 503 with a request id and never leak paths', async () => {
  const incoming = path.join(storageDir, '.incoming');
  fs.rmSync(incoming, { recursive: true, force: true });
  try {
    const { sectionId } = (await pool.query('SELECT id AS "sectionId" FROM sections LIMIT 1')).rows[0];
    const r = await api('POST', `/admin/sections/${sectionId}/resources`, { token: admin.token, form: uploadForm() });
    assert.equal(r.status, 503);
    assert.equal(r.data.error, 'File storage is temporarily unavailable');
    assert.equal(r.data.requestId, r.headers.get('x-request-id'));
    assert.ok(!JSON.stringify(r.data).includes(storageDir));
  } finally { fs.mkdirSync(incoming, { recursive: true }); }
  assert.equal((await api('GET', '/health')).status, 200);
});

// ---------- Phase 10: user management ----------
test('user updates are validated, idempotent, protected against self-lockout, and audited', async () => {
  const dave = await makeUser('user', 'dave');
  const url = (id) => `/admin/users/${id}`;
  const patch = (id, json, token = admin.token) => api('PATCH', url(id), { token, json });

  for (const bad of [{}, { isActive: 'false' }, { role: 'superadmin' }, { role: 5 }, { isActive: null }]) assert.equal((await patch(dave.id, bad)).status, 400, JSON.stringify(bad));
  assert.equal((await patch('not-a-uuid', { role: 'user' })).status, 400);
  assert.equal((await patch('11111111-1111-4111-8111-111111111111', { role: 'user' })).status, 404);

  // Self-protection: an admin cannot demote or deactivate themselves.
  assert.equal((await patch(admin.id, { role: 'user' })).status, 409);
  assert.equal((await patch(admin.id, { isActive: false })).status, 409);
  assert.equal((await patch(admin.id, { role: 'admin' })).status, 200); // no change requested → harmless no-op

  const before = (await pool.query("SELECT COUNT(*)::int AS n FROM audit_logs WHERE entity_type = 'user'")).rows[0].n;
  assert.equal((await patch(dave.id, { role: 'user', isActive: true })).status, 200); // already the case
  assert.equal((await pool.query("SELECT COUNT(*)::int AS n FROM audit_logs WHERE entity_type = 'user'")).rows[0].n, before); // no-op writes no audit row

  const changed = await patch(dave.id, { role: 'admin', isActive: false });
  assert.deepEqual(Object.keys(changed.data.user).sort(), ['createdAt', 'id', 'isActive', 'name', 'role', 'updatedAt', 'username']);
  const rows = (await pool.query("SELECT action, admin_user_id, entity_id, metadata FROM audit_logs WHERE entity_type = 'user' AND entity_id = $1 ORDER BY action", [dave.id])).rows;
  assert.deepEqual(rows.map((r) => r.action), ['user.deactivate', 'user.role_change']);
  assert.ok(rows.every((r) => r.admin_user_id === admin.id));
  assert.deepEqual(rows[1].metadata, { username: 'dave', from: 'user', to: 'admin' });
  assert.ok(!JSON.stringify(rows).match(/password|recovery|token/i));
});

test('user list: pagination, filters, literal search, and no credential fields', async () => {
  await makeUser('user', 'zed_1'); await makeUser('user', 'zedx1'); await makeUser('user', 'pct%user');
  await pool.query("UPDATE users SET is_active = false WHERE username = 'zedx1'");

  const all = await api('GET', '/admin/users?limit=3', { token: admin.token });
  assert.equal(all.status, 200);
  assert.equal(all.data.users.length, 3);
  assert.ok(all.data.pagination.total >= 8);
  const p2 = await api('GET', '/admin/users?limit=3&page=2', { token: admin.token });
  assert.ok(!p2.data.users.some((u) => all.data.users.some((x) => x.id === u.id))); // pages do not overlap
  for (const u of all.data.users) assert.deepEqual(Object.keys(u).sort(), ['createdAt', 'id', 'isActive', 'name', 'role', 'updatedAt', 'username']);

  const names = async (qs) => (await api('GET', `/admin/users?${qs}`, { token: admin.token })).data.users.map((u) => u.username).sort();
  assert.deepEqual(await names('q=zed_1'), ['zed_1']); // "_" is literal, not a wildcard
  assert.deepEqual(await names('q=%25'), ['pct%user']); // "%" is literal too
  assert.deepEqual(await names('q=ZED'), ['zed_1', 'zedx1']); // case-insensitive, matches usernames
  assert.deepEqual(await names('q=zed&status=inactive'), ['zedx1']);
  assert.deepEqual(await names('q=zed&status=active'), ['zed_1']);
  assert.ok((await names('role=admin')).includes('dave'));
  assert.ok(!(await names('role=user')).includes('dave'));

  for (const qs of ['role=owner', 'status=banned', 'limit=0', 'limit=500', 'page=0', 'q=a&q=b']) assert.equal((await api('GET', `/admin/users?${qs}`, { token: admin.token })).status, 400, qs);
});

// ---------- Phase 10: statistics ----------
test.describe('statistics', () => {
  before(async () => {
    const dl = (user, resource, at) => pool.query('INSERT INTO downloads (user_id, resource_id, created_at) VALUES ($1, $2, $3)', [user.id, resource, at]);
    const view = (user, resource, at, seconds) => pool.query('INSERT INTO resource_views (user_id, resource_id, started_at, duration_seconds) VALUES ($1, $2, $3, $4)', [user.id, resource, at, seconds]);
    for (let i = 0; i < 3; i += 1) await dl(alice, r1, ago(60_000 * (i + 1)));
    await dl(bob, r1, ago(120_000)); await dl(alice, r2, ago(180_000));
    await dl(alice, r2, ago(400 * DAY)); // outside every window except "all"
    await view(alice, r2, ago(60_000), 100); await view(alice, r2, ago(120_000), 200); await view(bob, r1, ago(180_000), 50);
    await pool.query('INSERT INTO user_sessions (user_id, started_at, last_activity_at) VALUES ($1, $2, $2)', [alice.id, ago(30_000)]);
    await pool.query('INSERT INTO user_sessions (user_id, started_at, last_activity_at) VALUES ($1, $2, $2)', [bob.id, ago(10 * DAY)]);
  });

  test('overview reports users, content and engagement', async () => {
    const { status, data } = await api('GET', '/admin/stats/overview', { token: admin.token });
    assert.equal(status, 200);
    const users = (await pool.query("SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE is_active)::int AS active, COUNT(*) FILTER (WHERE role = 'admin' AND is_active)::int AS admins FROM users")).rows[0];
    assert.deepEqual([data.users.total, data.users.active, data.users.inactive, data.users.admins], [users.total, users.active, users.total - users.active, users.admins]);
    assert.equal(data.users.newLast7Days, users.total);
    assert.equal(data.users.activeLast7Days, 1); // only alice's session is recent
    assert.deepEqual([data.content.semesters, data.content.subjects, data.content.sections, data.content.resources], [1, 1, 1, 2]);
    const bytes = (await pool.query('SELECT SUM(file_size)::int AS s FROM resources')).rows[0].s;
    assert.equal(data.content.storageBytes, bytes);
    assert.deepEqual(data.engagement, { downloads: 6, downloadsLast7Days: 5, views: 3, viewsLast7Days: 3, readingSeconds: 350 });
  });

  test('top resources rank by downloads, views or reading time within a period, without private fields', async () => {
    const top = async (qs) => (await api('GET', `/admin/stats/top-resources${qs}`, { token: admin.token })).data;
    let d = await top('?metric=downloads&period=all');
    assert.deepEqual(d.resources.map((r) => [r.title, r.value]), [['Resource One', 4], ['Resource Two', 2]]);
    assert.deepEqual(Object.keys(d.resources[0]).sort(), ['id', 'section', 'semester', 'subject', 'title', 'value']);
    assert.deepEqual([d.resources[0].section, d.resources[0].subject, d.resources[0].semester], ['Notes', 'Data Structures', 'Semester 1']);
    d = await top('?metric=downloads&period=week');
    assert.deepEqual(d.resources.map((r) => [r.title, r.value]), [['Resource One', 4], ['Resource Two', 1]]); // the 400-day-old download drops out
    d = await top('?metric=views');
    assert.deepEqual(d.resources.map((r) => [r.title, r.value]), [['Resource Two', 2], ['Resource One', 1]]);
    d = await top('?metric=reading&limit=1');
    assert.deepEqual(d.resources.map((r) => [r.title, r.value]), [['Resource Two', 300]]);
    assert.equal((await top('')).metric, 'downloads'); // defaults
    for (const qs of ['?metric=likes', '?period=year', '?limit=0', '?limit=51', '?metric=views&metric=reading']) {
      assert.equal((await api('GET', `/admin/stats/top-resources${qs}`, { token: admin.token })).status, 400, qs);
    }
  });

  test('activity is a zero-filled per-day series ending today (UTC)', async () => {
    const { status, data } = await api('GET', '/admin/stats/activity?days=7', { token: admin.token });
    assert.equal(status, 200);
    assert.equal(data.series.length, 7);
    const today = new Date().toISOString().slice(0, 10);
    assert.equal(data.series.at(-1).date, today);
    assert.equal(data.series[0].date, new Date(Date.now() - 6 * DAY).toISOString().slice(0, 10));
    assert.deepEqual(data.series.at(-1), { date: today, downloads: 5, views: 3, readingSeconds: 350, newUsers: (await pool.query('SELECT COUNT(*)::int AS n FROM users')).rows[0].n, activeUsers: 1 });
    assert.deepEqual(data.series[0], { date: data.series[0].date, downloads: 0, views: 0, readingSeconds: 0, newUsers: 0, activeUsers: 0 });
    assert.equal((await api('GET', '/admin/stats/activity', { token: admin.token })).data.series.length, 30); // default
    assert.equal((await api('GET', '/admin/stats/activity?days=1', { token: admin.token })).data.series.length, 1);
    for (const qs of ['?days=0', '?days=91', '?days=abc', '?days=1.5']) assert.equal((await api('GET', `/admin/stats/activity${qs}`, { token: admin.token })).status, 400, qs);
  });
});

// Runs last: it rewrites who is an admin.
test('two admins demoting each other at the same time can never remove the last admin', async () => {
  await pool.query("UPDATE users SET role = 'user' WHERE role = 'admin'");
  const a = await makeUser('admin', 'race_a'); const b = await makeUser('admin', 'race_b');
  for (let round = 0; round < 5; round += 1) {
    await pool.query("UPDATE users SET role = 'admin', is_active = true WHERE id IN ($1, $2)", [a.id, b.id]);
    const results = await Promise.all([
      api('PATCH', `/admin/users/${b.id}`, { token: a.token, json: { role: 'user' } }),
      api('PATCH', `/admin/users/${a.id}`, { token: b.token, json: { role: 'user' } }),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 403], `round ${round}`);
    assert.equal((await pool.query("SELECT COUNT(*)::int AS n FROM users WHERE role = 'admin' AND is_active")).rows[0].n, 1, `round ${round}`);
  }
});
