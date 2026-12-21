import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, stop, api, makeUser, seedHierarchy, uploadPdf, pool } from './helpers.js';

let admin; let alice; let bob; let inactive; let resId;
before(async () => {
  await start();
  admin = await makeUser('admin'); alice = await makeUser('user', 'alice'); bob = await makeUser('user', 'bob'); inactive = await makeUser('user', 'gone');
  await pool.query('UPDATE users SET is_active = false WHERE id = $1', [inactive.id]);
  const ids = await seedHierarchy(admin);
  resId = (await uploadPdf(admin, ids.sectionId, { title: 'Fresh Notes' })).data.resource.id;
});
after(stop);

test('notification routes require login; broadcast requires admin', async () => {
  assert.equal((await api('GET', '/me/notifications')).status, 401);
  assert.equal((await api('POST', '/me/push-subscriptions')).status, 401);
  assert.equal((await api('POST', '/admin/notifications', { json: { title: 'x', message: 'y' } })).status, 401);
  assert.equal((await api('POST', '/admin/notifications', { token: alice.token, json: { title: 'x', message: 'y' } })).status, 403);
});

test('admin broadcast reaches every active user only, validates input, and is audited', async () => {
  assert.equal((await api('POST', '/admin/notifications', { token: admin.token, json: { title: '', message: 'y' } })).status, 400);
  assert.equal((await api('POST', '/admin/notifications', { token: admin.token, json: { title: 'x', message: 'y', resourceId: 'nope' } })).status, 400);
  assert.equal((await api('POST', '/admin/notifications', { token: admin.token, json: { title: 'x', message: 'y', resourceId: '00000000-0000-4000-8000-000000000000' } })).status, 404);
  const sent = await api('POST', '/admin/notifications', { token: admin.token, json: { title: 'New notes', message: 'Fresh Notes were added', resourceId: resId } });
  assert.equal(sent.status, 201);
  assert.equal(sent.data.recipients, 3); // admin, alice, bob — not the deactivated account
  assert.equal((await pool.query('SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1', [inactive.id])).rows[0].n, 0);
  assert.equal((await pool.query("SELECT COUNT(*)::int AS n FROM audit_logs WHERE action = 'notification.broadcast'")).rows[0].n, 1);
});

test('users list, count, read, read-all and delete only their own notifications', async () => {
  await api('POST', '/admin/notifications', { token: admin.token, json: { title: 'Second', message: 'Another one' } });
  const list = await api('GET', '/me/notifications', { token: alice.token });
  assert.equal(list.data.pagination.total, 2);
  assert.equal(list.data.unreadCount, 2);
  assert.equal(list.data.notifications[0].title, 'Second');
  assert.equal(list.data.notifications[0].resource, null);
  assert.deepEqual(list.data.notifications[1].resource, { id: resId, title: 'Fresh Notes' });
  assert.equal((await api('GET', '/me/notifications?unread=maybe', { token: alice.token })).status, 400);

  const [first] = list.data.notifications;
  assert.equal((await api('PATCH', `/me/notifications/${first.id}/read`, { token: bob.token })).status, 404, "cannot read someone else's");
  assert.equal((await api('PATCH', `/me/notifications/${first.id}/read`, { token: alice.token })).status, 204);
  assert.equal((await api('PATCH', `/me/notifications/${first.id}/read`, { token: alice.token })).status, 204, 'idempotent');
  assert.equal((await api('GET', '/me/notifications/unread-count', { token: alice.token })).data.unreadCount, 1);
  assert.equal((await api('GET', '/me/notifications?unread=true', { token: alice.token })).data.pagination.total, 1);

  assert.equal((await api('DELETE', `/me/notifications/${first.id}`, { token: bob.token })).status, 204);
  assert.equal((await api('GET', '/me/notifications', { token: alice.token })).data.pagination.total, 2, "bob's delete did not touch alice's");

  assert.deepEqual((await api('POST', '/me/notifications/read-all', { token: alice.token })).data, { updated: 1 });
  assert.equal((await api('GET', '/me/notifications/unread-count', { token: bob.token })).data.unreadCount, 2, 'other users unaffected');
  assert.equal((await api('DELETE', `/me/notifications/${first.id}`, { token: alice.token })).status, 204);
  assert.equal((await api('GET', '/me/notifications', { token: alice.token })).data.pagination.total, 1);
});

test('push subscriptions: validated, de-duplicated, capped, never reveal the token, private per user', async () => {
  const token = JSON.stringify({ endpoint: 'https://push.example/abc123', keys: { p256dh: 'k', auth: 'a' } });
  assert.equal((await api('POST', '/me/push-subscriptions', { token: alice.token, json: { provider: 'sms', token } })).status, 400);
  assert.equal((await api('POST', '/me/push-subscriptions', { token: alice.token, json: { provider: 'webpush', token: 'short' } })).status, 400);

  const first = await api('POST', '/me/push-subscriptions', { token: alice.token, json: { provider: 'webpush', token, deviceName: 'Laptop' } });
  assert.equal(first.status, 201);
  assert.ok(!JSON.stringify(first.data).includes('push.example'), 'token not echoed');
  const again = await api('POST', '/me/push-subscriptions', { token: alice.token, json: { provider: 'webpush', token } });
  assert.equal(again.status, 200);
  assert.equal(again.data.subscription.id, first.data.subscription.id);
  assert.equal(again.data.subscription.deviceName, 'Laptop', 'existing name kept');
  assert.equal((await pool.query('SELECT COUNT(*)::int AS n FROM push_subscriptions WHERE user_id = $1', [alice.id])).rows[0].n, 1);

  const parallel = await Promise.all([1, 2, 3].map(() => api('POST', '/me/push-subscriptions', { token: bob.token, json: { provider: 'fcm', token: 'fcm-token-same-device-1' } })));
  assert.equal((await pool.query('SELECT COUNT(*)::int AS n FROM push_subscriptions WHERE user_id = $1', [bob.id])).rows[0].n, 1, 'parallel duplicates collapse to one row');
  void parallel;

  const listed = await api('GET', '/me/push-subscriptions', { token: alice.token });
  assert.equal(listed.data.subscriptions.length, 1);
  assert.ok(!JSON.stringify(listed.data).includes('push.example'));
  assert.equal((await api('GET', '/me/push-subscriptions', { token: bob.token })).data.subscriptions.length, 1);

  assert.equal((await api('DELETE', `/me/push-subscriptions/${first.data.subscription.id}`, { token: bob.token })).status, 204);
  assert.equal((await api('GET', '/me/push-subscriptions', { token: alice.token })).data.subscriptions.length, 1, "bob cannot delete alice's");
  assert.equal((await api('DELETE', `/me/push-subscriptions/${first.data.subscription.id}`, { token: alice.token })).status, 204);

  for (let i = 0; i < 10; i++) assert.equal((await api('POST', '/me/push-subscriptions', { token: alice.token, json: { provider: 'fcm', token: `device-token-number-${i}` } })).status, 201);
  assert.equal((await api('POST', '/me/push-subscriptions', { token: alice.token, json: { provider: 'fcm', token: 'device-token-number-11' } })).status, 409, 'device cap');
  assert.equal((await api('POST', '/me/push-subscriptions', { token: alice.token, json: { provider: 'fcm', token: 'device-token-number-3' } })).status, 200, 'existing device still updates at cap');
});
