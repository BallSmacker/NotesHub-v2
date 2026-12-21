import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, stop, api, makeUser, seedHierarchy, uploadPdf, pool } from './helpers.js';

let admin; let user;
before(async () => { await start(); admin = await makeUser('admin'); user = await makeUser('user'); });
after(stop);

test('hierarchy is empty until an admin creates it, then readable publicly and ordered', async () => {
  assert.deepEqual((await api('GET', '/semesters')).data, { semesters: [] });
  const ids = await seedHierarchy(admin);
  await api('POST', '/admin/semesters', { token: admin.token, json: { name: 'Semester 0', displayOrder: 0 } });

  const sems = await api('GET', '/semesters'); // no token: public
  assert.equal(sems.status, 200);
  assert.deepEqual(sems.data.semesters.map((s) => s.name), ['Semester 0', 'Semester 1']);

  const subs = await api('GET', `/semesters/${ids.semesterId}/subjects`);
  assert.equal(subs.data.semester.name, 'Semester 1');
  assert.equal(subs.data.subjects[0].name, 'Data Structures');
  assert.equal(subs.data.subjects[0].sectionCount, 1);

  const secs = await api('GET', `/subjects/${ids.subjectId}/sections`);
  assert.equal(secs.data.subject.semesterName, 'Semester 1');
  assert.equal(secs.data.sections[0].id, ids.sectionId);
});

test('malformed and unknown ids are rejected cleanly', async () => {
  assert.equal((await api('GET', '/semesters/not-a-uuid/subjects')).status, 400);
  assert.equal((await api('GET', '/semesters/00000000-0000-4000-8000-000000000000/subjects')).status, 404);
  assert.equal((await api('GET', '/sections/00000000-0000-4000-8000-000000000000/resources')).status, 404);
  assert.equal((await api('GET', '/resources/00000000-0000-4000-8000-000000000000')).status, 404);
});

test('admin mutations require admin; names are validated; duplicates conflict', async () => {
  assert.equal((await api('POST', '/admin/semesters', { json: { name: 'X' } })).status, 401);
  assert.equal((await api('POST', '/admin/semesters', { token: user.token, json: { name: 'X' } })).status, 403);
  assert.equal((await api('POST', '/admin/semesters', { token: admin.token, json: { name: '' } })).status, 400);
  assert.equal((await api('POST', '/admin/semesters', { token: admin.token, json: { name: 'Semester 1' } })).status, 409);
  assert.equal((await api('POST', '/admin/semesters', { token: admin.token, json: { name: 'Bad', displayOrder: -4 } })).status, 400);
});

test('update works; delete is refused while children exist, allowed once empty; actions are audited', async () => {
  const ids = await seedHierarchy(admin, { semester: 'Semester 9', subject: 'Networks', section: 'Labs' });
  const renamed = await api('PATCH', `/admin/subjects/${ids.subjectId}`, { token: admin.token, json: { name: 'Computer Networks' } });
  assert.equal(renamed.data.subject.name, 'Computer Networks');
  assert.equal((await api('PATCH', `/admin/subjects/${ids.subjectId}`, { token: admin.token, json: {} })).status, 400);

  assert.equal((await api('DELETE', `/admin/semesters/${ids.semesterId}`, { token: admin.token })).status, 409);
  assert.equal((await api('DELETE', `/admin/subjects/${ids.subjectId}`, { token: admin.token })).status, 409);
  assert.equal((await api('DELETE', `/admin/sections/${ids.sectionId}`, { token: admin.token })).status, 204);
  assert.equal((await api('DELETE', `/admin/subjects/${ids.subjectId}`, { token: admin.token })).status, 204);
  assert.equal((await api('DELETE', `/admin/semesters/${ids.semesterId}`, { token: admin.token })).status, 204);
  const audit = await pool.query("SELECT COUNT(*)::int AS n FROM audit_logs WHERE action LIKE '%.delete'");
  assert.equal(audit.rows[0].n, 3);
});

test('resource listing, detail and search return public metadata only, with pagination and literal wildcard matching', async () => {
  const ids = await seedHierarchy(admin, { semester: 'Semester 5', subject: 'Operating Systems', section: 'Question Papers' });
  for (const title of ['Process Scheduling', 'Deadlocks 100% explained', 'Memory Management']) {
    assert.equal((await uploadPdf(admin, ids.sectionId, { title, description: `About ${title}` })).status, 201);
  }
  const list = await api('GET', `/sections/${ids.sectionId}/resources?limit=2`);
  assert.equal(list.data.resources.length, 2);
  assert.deepEqual(list.data.pagination, { page: 1, limit: 2, total: 3, totalPages: 2 });
  const leaked = JSON.stringify(list.data);
  assert.ok(!/storage_path|storagePath|uploaded_by|original_filename|\.pdf"/.test(leaked), 'internal fields must not leak');

  const detail = await api('GET', `/resources/${list.data.resources[0].id}`);
  assert.equal(detail.data.resource.subject.name, 'Operating Systems');

  assert.equal((await api('GET', '/search?q=scheduling')).data.resources.length, 1);
  assert.equal((await api('GET', '/search?q=operating')).data.pagination.total, 3);          // subject name
  assert.equal((await api('GET', '/search?q=memory%20management')).data.resources.length, 1); // multi-term AND
  assert.equal((await api('GET', '/search?q=0%25')).data.resources.length, 1);                // "%" is literal, not a wildcard
  assert.equal((await api('GET', `/search?q=notes&subjectId=${ids.subjectId}`)).data.resources.length, 0);
  assert.equal((await api('GET', '/search?q=process&limit=500')).status, 400);
  assert.equal((await api('GET', '/search?q=process&page=0')).status, 400);
  assert.equal((await api('GET', '/search?q=a&q=b')).status, 400);
  assert.equal((await api('GET', '/search')).status, 400);
});
