import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, stop, api, makeUser, seedHierarchy, uploadPdf, pool } from './helpers.js';

let admin; let alice; let bob; let carol; let r1; let r2;
before(async () => {
  await start();
  admin = await makeUser('admin'); alice = await makeUser('user', 'alice'); bob = await makeUser('user', 'bob'); carol = await makeUser('user', 'carol');
  const ids = await seedHierarchy(admin);
  r1 = (await uploadPdf(admin, ids.sectionId, { title: 'Resource One' })).data.resource.id;
  r2 = (await uploadPdf(admin, ids.sectionId, { title: 'Resource Two' })).data.resource.id;
});
after(stop);

test('every student route requires authentication', async () => {
  for (const [m, p] of [['GET', '/me/bookmarks'], ['PUT', `/me/bookmarks/${r1}`], ['GET', '/me/downloads'], ['GET', '/me/views'], ['POST', '/me/views'],
    ['POST', '/me/sessions'], ['GET', '/me/preferences'], ['GET', '/leaderboard']]) {
    assert.equal((await api(m, p)).status, 401, `${m} ${p}`);
  }
});

test('bookmarks: idempotent add, listing, removal, validation, and strict per-user isolation', async () => {
  const first = await api('PUT', `/me/bookmarks/${r1}`, { token: alice.token });
  assert.equal(first.status, 201);
  assert.equal((await api('PUT', `/me/bookmarks/${r1}`, { token: alice.token })).status, 200); // duplicate is a no-op
  assert.equal((await pool.query('SELECT COUNT(*)::int AS n FROM bookmarks WHERE user_id = $1', [alice.id])).rows[0].n, 1);
  await api('PUT', `/me/bookmarks/${r2}`, { token: alice.token });

  const mine = await api('GET', '/me/bookmarks?limit=1', { token: alice.token });
  assert.equal(mine.data.bookmarks.length, 1);
  assert.equal(mine.data.pagination.total, 2);
  assert.equal(mine.data.bookmarks[0].title, 'Resource Two'); // newest first
  assert.equal((await api('GET', '/me/bookmarks', { token: bob.token })).data.pagination.total, 0);

  assert.equal((await api('PUT', '/me/bookmarks/00000000-0000-4000-8000-000000000000', { token: alice.token })).status, 404);
  assert.equal((await api('PUT', '/me/bookmarks/nope', { token: alice.token })).status, 400);

  // Bob deleting "his" bookmark for r1 must not touch Alice's
  assert.equal((await api('DELETE', `/me/bookmarks/${r1}`, { token: bob.token })).status, 204);
  assert.equal((await api('GET', '/me/bookmarks', { token: alice.token })).data.pagination.total, 2);
  assert.equal((await api('DELETE', `/me/bookmarks/${r1}`, { token: alice.token })).status, 204);
  assert.equal((await api('GET', '/me/bookmarks', { token: alice.token })).data.pagination.total, 1);
});

test('downloads are recorded per user, not double counted within 60s, and views of PDFs do not count as downloads', async () => {
  await api('GET', `/resources/${r1}/file`, { token: alice.token });
  assert.equal((await api('GET', '/me/downloads', { token: alice.token })).data.pagination.total, 0);
  await api('GET', `/resources/${r1}/download`, { token: alice.token });
  await api('GET', `/resources/${r1}/download`, { token: alice.token });
  const list = await api('GET', '/me/downloads', { token: alice.token });
  assert.equal(list.data.pagination.total, 1);
  assert.equal(list.data.downloads[0].title, 'Resource One');
  assert.equal((await api('GET', '/me/downloads', { token: bob.token })).data.pagination.total, 0);
});

test('view tracking: parallel starts create one row, duration is monotonic and bounded, other users cannot touch it', async () => {
  const [a, b] = await Promise.all([1, 2].map(() => api('POST', '/me/views', { token: alice.token, json: { resourceId: r2 } })));
  assert.equal(a.data.view.id, b.data.view.id, 'StrictMode-style double start reuses one view');
  assert.deepEqual([a.status, b.status].sort(), [200, 201]);
  assert.equal((await pool.query('SELECT COUNT(*)::int AS n FROM resource_views WHERE user_id = $1', [alice.id])).rows[0].n, 1);
  const id = a.data.view.id;

  // Claiming an hour of reading one second after starting is capped to elapsed time (+ small grace)
  const inflated = await api('PATCH', `/me/views/${id}`, { token: alice.token, json: { durationSeconds: 3600 } });
  assert.ok(inflated.data.view.durationSeconds <= 10, `capped, got ${inflated.data.view.durationSeconds}`);
  // Backdate the start to simulate real reading time, then report progress
  await pool.query("UPDATE resource_views SET started_at = now() - interval '600 seconds' WHERE id = $1", [id]);
  assert.equal((await api('PATCH', `/me/views/${id}`, { token: alice.token, json: { durationSeconds: 300 } })).data.view.durationSeconds, 300);
  assert.equal((await api('PATCH', `/me/views/${id}`, { token: alice.token, json: { durationSeconds: 100 } })).data.view.durationSeconds, 300, 'never decreases');

  assert.equal((await api('PATCH', `/me/views/${id}`, { token: bob.token, json: { durationSeconds: 5 } })).status, 404);
  assert.equal((await api('PATCH', `/me/views/${id}`, { token: alice.token, json: { durationSeconds: -1 } })).status, 400);
  assert.equal((await api('PATCH', `/me/views/${id}`, { token: alice.token, json: { durationSeconds: 'lots' } })).status, 400);
  assert.equal((await api('POST', '/me/views', { token: alice.token, json: { resourceId: '00000000-0000-4000-8000-000000000000' } })).status, 404);
  assert.equal((await api('POST', '/me/views', { token: alice.token, json: {} })).status, 400);

  const hist = await api('GET', '/me/views', { token: alice.token });
  assert.equal(hist.data.views[0].title, 'Resource Two');
  assert.equal(hist.data.views[0].durationSeconds, 300);
  assert.equal((await api('GET', '/me/views', { token: bob.token })).data.pagination.total, 0);
});

test('sessions: one open session per user, heartbeat is bounded, end is idempotent, ownership enforced', async () => {
  const [s1, s2] = await Promise.all([1, 2].map(() => api('POST', '/me/sessions', { token: alice.token })));
  assert.equal(s1.data.session.id, s2.data.session.id);
  const id = s1.data.session.id;
  assert.ok((await api('POST', `/me/sessions/${id}/heartbeat`, { token: alice.token, json: { activeSeconds: 80000 } })).data.session.activeSeconds <= 10);
  assert.equal((await api('POST', `/me/sessions/${id}/heartbeat`, { token: bob.token, json: { activeSeconds: 1 } })).status, 404);
  assert.equal((await api('POST', `/me/sessions/${id}/end`, { token: bob.token })).status, 404);
  const ended = await api('POST', `/me/sessions/${id}/end`, { token: alice.token });
  assert.ok(ended.data.session.endedAt);
  assert.equal((await api('POST', `/me/sessions/${id}/end`, { token: alice.token })).status, 200);
  assert.equal((await api('POST', `/me/sessions/${id}/heartbeat`, { token: alice.token, json: { activeSeconds: 1 } })).status, 404, 'cannot heartbeat an ended session');
  assert.equal((await api('POST', '/me/sessions', { token: alice.token })).status, 201, 'new session after the old one ended');
});

test('leaderboard ranks by reading time, hides opted-out users everywhere, and reports the caller’s own rank', async () => {
  const give = (user, resourceId, seconds) => pool.query(
    "INSERT INTO resource_views (user_id, resource_id, started_at, duration_seconds) VALUES ($1, $2, now() - interval '1 hour', $3)", [user.id, resourceId, seconds]);
  await give(bob, r1, 900); await give(bob, r2, 600); await give(carol, r1, 1200);
  // alice already has 300s from the view test

  let lb = await api('GET', '/leaderboard?period=all', { token: alice.token });
  assert.deepEqual(lb.data.entries.map((e) => [e.rank, e.username, e.studySeconds]), [[1, 'bob', 1500], [2, 'carol', 1200], [3, 'alice', 300]]);
  assert.equal(lb.data.entries[2].isCurrentUser, true);
  assert.deepEqual(lb.data.currentUser, { optedOut: false, rank: 3, studySeconds: 300 });
  assert.ok(!JSON.stringify(lb.data).includes(bob.id), 'user ids are not exposed');

  assert.equal((await api('PATCH', '/me/preferences', { token: bob.token, json: { leaderboardOptOut: 'yes' } })).status, 400);
  assert.deepEqual((await api('PATCH', '/me/preferences', { token: bob.token, json: { leaderboardOptOut: true } })).data, { leaderboardOptOut: true });
  assert.deepEqual((await api('GET', '/me/preferences', { token: bob.token })).data, { leaderboardOptOut: true });

  lb = await api('GET', '/leaderboard?period=all', { token: alice.token });
  assert.deepEqual(lb.data.entries.map((e) => e.username), ['carol', 'alice']);
  assert.deepEqual(lb.data.entries.map((e) => e.rank), [1, 2]);
  const bobView = await api('GET', '/leaderboard?period=all', { token: bob.token });
  assert.deepEqual(bobView.data.currentUser, { optedOut: true, rank: null, studySeconds: 0 });
  assert.ok(!bobView.data.entries.some((e) => e.username === 'bob'));

  assert.equal((await api('GET', '/leaderboard?period=decade', { token: alice.token })).status, 400);
  assert.equal((await api('GET', '/leaderboard?limit=1&period=all', { token: alice.token })).data.entries.length, 1);
  // Week window excludes reading older than 7 days
  await pool.query("UPDATE resource_views SET started_at = now() - interval '10 days' WHERE user_id = $1", [carol.id]);
  assert.deepEqual((await api('GET', '/leaderboard?period=week', { token: alice.token })).data.entries.map((e) => e.username), ['alice']);
});
