// Integration-test harness. Requires a PostgreSQL database whose name ends in "_test" with
// schema.sql, phase1-fixes.sql and phase6-8-migration.sql applied. It deletes all rows, so it refuses any other DB.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

if (!process.env.DB_NAME?.endsWith('_test')) {
  throw new Error('Refusing to run: DB_NAME must end with "_test" (these tests delete all data).');
}
process.env.JWT_ACCESS_SECRET ||= 'integration_test_secret_at_least_32_bytes_long';
process.env.STORAGE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'noteshub-test-'));
process.env.MAX_PDF_SIZE_MB = '1';
process.env.NODE_ENV = 'test';

const { default: app } = await import('../src/app.js');
const { pool } = await import('../src/database/pool.js');
const { createAccessToken } = await import('../src/utils/token.js');
export const storageDir = process.env.STORAGE_DIR;
export { pool };

let server; let base;
export async function start() {
  const col = await pool.query("SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='leaderboard_opt_out'");
  if (!col.rowCount) throw new Error('Apply docs/database/phase6-8-migration.sql to the test database first.');
  const idx = await pool.query("SELECT 1 FROM pg_indexes WHERE indexname='idx_push_subscriptions_user_provider_token'");
  if (!idx.rowCount) throw new Error('Apply docs/database/phase9-migration.sql to the test database first.');
  await resetDb();
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
}
export async function stop() { server?.close(); await pool.end(); fs.rmSync(storageDir, { recursive: true, force: true }); }

export async function resetDb() {
  for (const t of ['audit_logs', 'analytics_events', 'push_subscriptions', 'notifications', 'resource_views', 'downloads', 'bookmarks',
    'user_sessions', 'resources', 'sections', 'subjects', 'semesters', 'refresh_tokens', 'users']) await pool.query(`DELETE FROM ${t}`);
}

// Inserts a user directly (auth endpoints are rate limited and already covered elsewhere) and mints a real access token.
export async function makeUser(role = 'user', username = `u_${randomUUID().slice(0, 8)}`) {
  const { rows } = await pool.query(
    `INSERT INTO users (name, username, password_hash, role, recovery_code_hash) VALUES ($1, $2, 'x', $3, 'x') RETURNING id, username, role`,
    [`Test ${username}`, username, role]);
  return { ...rows[0], token: await createAccessToken(rows[0]) };
}

export async function api(method, route, { token, json, form } = {}) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  let body;
  if (json !== undefined) { headers['content-type'] = 'application/json'; body = JSON.stringify(json); }
  if (form) body = form;
  const res = await fetch(base + route, { method, headers, body });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
  return { status: res.status, data, headers: res.headers };
}

export const pdfBytes = (note = '') => Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n% ${note}\n%%EOF\n`);

export function uploadForm({ title = 'Unit 1 Notes', description, bytes = pdfBytes(), filename = 'unit1.pdf', type = 'application/pdf' } = {}) {
  const form = new FormData();
  if (title !== null) form.set('title', title);
  if (description) form.set('description', description);
  form.set('file', new Blob([bytes], { type }), filename);
  return form;
}

// Creates semester → subject → section through the admin API and returns the ids.
export async function seedHierarchy(admin, names = {}) {
  const sem = await api('POST', '/admin/semesters', { token: admin.token, json: { name: names.semester ?? 'Semester 1' } });
  const sub = await api('POST', `/admin/semesters/${sem.data.semester.id}/subjects`, { token: admin.token, json: { name: names.subject ?? 'Data Structures' } });
  const sec = await api('POST', `/admin/subjects/${sub.data.subject.id}/sections`, { token: admin.token, json: { name: names.section ?? 'Notes' } });
  return { semesterId: sem.data.semester.id, subjectId: sub.data.subject.id, sectionId: sec.data.section.id };
}
export async function uploadPdf(admin, sectionId, opts) {
  const r = await api('POST', `/admin/sections/${sectionId}/resources`, { token: admin.token, form: uploadForm(opts) });
  return r;
}
