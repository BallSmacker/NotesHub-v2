import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { start, stop, api, makeUser, seedHierarchy, uploadPdf, uploadForm, pdfBytes, pool, storageDir } from './helpers.js';

let admin; let user; let ids;
const stored = () => fs.readdirSync(storageDir).filter((f) => f.endsWith('.pdf'));
const incoming = () => fs.readdirSync(path.join(storageDir, '.incoming'));
before(async () => { await start(); admin = await makeUser('admin'); user = await makeUser('user'); ids = await seedHierarchy(admin); });
after(stop);

test('valid PDF upload: stored privately under a server-generated name, no path in response', async () => {
  const r = await uploadPdf(admin, ids.sectionId, { title: 'Unit 1', filename: '../../evil name.pdf' });
  assert.equal(r.status, 201);
  assert.equal(r.data.resource.title, 'Unit 1');
  assert.ok(!JSON.stringify(r.data).includes(storageDir));
  const row = (await pool.query('SELECT storage_path, original_filename, mime_type, uploaded_by FROM resources WHERE id = $1', [r.data.resource.id])).rows[0];
  assert.match(row.storage_path, /^[0-9a-f-]{36}\.pdf$/);
  assert.ok(!row.original_filename.includes('/') && !row.original_filename.includes('..'), 'client path stripped');
  assert.equal(row.uploaded_by, admin.id);
  assert.ok(fs.existsSync(path.join(storageDir, row.storage_path)));
  assert.equal(incoming().length, 0, 'temp dir is cleaned up');
});

test('uploads are rejected for non-admins, anonymous users, fake PDFs, wrong types, oversize files and bad metadata', async () => {
  const before = stored().length;
  assert.equal((await api('POST', `/admin/sections/${ids.sectionId}/resources`, { form: uploadForm() })).status, 401);
  assert.equal((await api('POST', `/admin/sections/${ids.sectionId}/resources`, { token: user.token, form: uploadForm() })).status, 403);
  // Claims to be a PDF by name and MIME type but the content is not
  assert.equal((await uploadPdf(admin, ids.sectionId, { bytes: Buffer.from('<html><script>alert(1)</script></html>'.repeat(5)) })).status, 400);
  // Truncated PDF (no EOF marker)
  assert.equal((await uploadPdf(admin, ids.sectionId, { bytes: Buffer.from('%PDF-1.4\n' + 'x'.repeat(200)) })).status, 400);
  // Wrong extension / wrong MIME type
  assert.equal((await uploadPdf(admin, ids.sectionId, { filename: 'notes.exe' })).status, 400);
  assert.equal((await uploadPdf(admin, ids.sectionId, { type: 'text/plain' })).status, 400);
  // Over the 1 MB test limit
  assert.equal((await uploadPdf(admin, ids.sectionId, { bytes: pdfBytes('y'.repeat(1_200_000)) })).status, 413);
  // Metadata problems must not leave a stored file behind
  assert.equal((await uploadPdf(admin, ids.sectionId, { title: null })).status, 400);
  assert.equal((await uploadPdf(admin, '00000000-0000-4000-8000-000000000000')).status, 404);
  assert.equal(stored().length, before, 'no files stored by rejected uploads');
  assert.equal(incoming().length, 0, 'no temp files left by rejected uploads');
});

test('file delivery requires login, sends safe headers, and never exposes storage details', async () => {
  const bytes = pdfBytes('delivery');
  const up = await uploadPdf(admin, ids.sectionId, { title: 'Deliver me', bytes, filename: 'réport "final".pdf' });
  const id = up.data.resource.id;

  assert.equal((await api('GET', `/resources/${id}/file`)).status, 401);
  const view = await api('GET', `/resources/${id}/file`, { token: user.token });
  assert.equal(view.status, 200);
  assert.ok(Buffer.compare(view.data, bytes) === 0, 'bytes identical');
  assert.equal(view.headers.get('content-type'), 'application/pdf');
  assert.match(view.headers.get('content-disposition'), /^inline; filename="r_port _final_\.pdf"; filename\*=UTF-8''r%C3%A9port%20_final_\.pdf$/);
  assert.equal(view.headers.get('cache-control'), 'private, no-store');
  assert.equal(view.headers.get('x-content-type-options'), 'nosniff');

  const dl = await api('GET', `/resources/${id}/download`, { token: user.token });
  assert.match(dl.headers.get('content-disposition'), /^attachment;/);
  assert.equal((await api('GET', '/resources/not-a-uuid/file', { token: user.token })).status, 400);
  assert.equal((await api('GET', '/resources/00000000-0000-4000-8000-000000000000/file', { token: user.token })).status, 404);
});

test('a tampered storage_path cannot be used for path traversal', async () => {
  const up = await uploadPdf(admin, ids.sectionId, { title: 'Tamper' });
  for (const bad of ['../../../etc/passwd', '/etc/passwd', '..%2f..%2fetc%2fpasswd', 'x.pdf']) {
    await pool.query('UPDATE resources SET storage_path = $2 WHERE id = $1', [up.data.resource.id, bad]);
    const r = await api('GET', `/resources/${up.data.resource.id}/file`, { token: user.token });
    assert.equal(r.status, 404, `rejected: ${bad}`);
    assert.ok(!r.data.toString().includes('root:'));
  }
});

test('metadata update, file replacement and deletion keep database and disk consistent', async () => {
  const up = await uploadPdf(admin, ids.sectionId, { title: 'Lifecycle', bytes: pdfBytes('v1') });
  const id = up.data.resource.id;
  const oldKey = (await pool.query('SELECT storage_path FROM resources WHERE id = $1', [id])).rows[0].storage_path;

  const patched = await api('PATCH', `/admin/resources/${id}`, { token: admin.token, json: { title: 'Lifecycle v2', description: 'new' } });
  assert.equal(patched.data.resource.title, 'Lifecycle v2');
  assert.equal((await api('PATCH', `/admin/resources/${id}`, { token: user.token, json: { title: 'nope' } })).status, 403);
  assert.equal((await api('PATCH', `/admin/resources/${id}`, { token: admin.token, json: { sectionId: '00000000-0000-4000-8000-000000000000' } })).status, 404);

  const replaced = await api('PUT', `/admin/resources/${id}/file`, { token: admin.token, form: uploadForm({ bytes: pdfBytes('v2'), filename: 'v2.pdf' }) });
  assert.equal(replaced.status, 200);
  const newKey = (await pool.query('SELECT storage_path FROM resources WHERE id = $1', [id])).rows[0].storage_path;
  assert.notEqual(newKey, oldKey);
  assert.ok(!fs.existsSync(path.join(storageDir, oldKey)), 'old file removed');
  assert.ok(fs.existsSync(path.join(storageDir, newKey)));
  const served = await api('GET', `/resources/${id}/file`, { token: user.token });
  assert.ok(served.data.toString('latin1').includes('v2'));

  assert.equal((await api('DELETE', `/admin/resources/${id}`, { token: user.token })).status, 403);
  assert.equal((await api('DELETE', `/admin/resources/${id}`, { token: admin.token })).status, 204);
  assert.ok(!fs.existsSync(path.join(storageDir, newKey)), 'file removed with row');
  assert.equal((await api('GET', `/resources/${id}`)).status, 404);
  assert.equal((await api('DELETE', `/admin/resources/${id}`, { token: admin.token })).status, 404);
});
