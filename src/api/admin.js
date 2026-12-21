import { http, safeId } from './http.js';

// Every function here needs an admin account. The server enforces that; the frontend guard only hides the screens.

export async function getOverview() {
  const { data } = await http.get('/admin/stats/overview');
  return data; // { users, content, engagement }
}

export async function getTopResources({ metric = 'downloads', period = 'month', limit } = {}) {
  const { data } = await http.get('/admin/stats/top-resources', { params: { metric, period, limit } });
  return data; // { metric, period, resources }
}

export async function getActivity(days) {
  const { data } = await http.get('/admin/stats/activity', { params: { days } });
  return data; // { days, series }
}

export async function listUsers({ q, role, status, page, limit } = {}) {
  const { data } = await http.get('/admin/users', { params: { q, role, status, page, limit } });
  return data; // { users, pagination }
}

export async function updateUser(userId, changes) {
  const { data } = await http.patch(`/admin/users/${safeId(userId)}`, changes); // changes: { isActive?, role? }
  return data.user;
}

// Hierarchy. Deleting a node that still has children is refused with 409 (the server never cascades).
export async function createSemester({ name, displayOrder }) {
  const { data } = await http.post('/admin/semesters', { name, displayOrder });
  return data.semester;
}

export async function updateSemester(semesterId, changes) {
  const { data } = await http.patch(`/admin/semesters/${safeId(semesterId)}`, changes);
  return data.semester;
}

export async function deleteSemester(semesterId) {
  await http.delete(`/admin/semesters/${safeId(semesterId)}`);
}

export async function createSubject(semesterId, { name, displayOrder }) {
  const { data } = await http.post(`/admin/semesters/${safeId(semesterId)}/subjects`, { name, displayOrder });
  return data.subject;
}

export async function createSection(subjectId, { name, displayOrder }) {
  const { data } = await http.post(`/admin/subjects/${safeId(subjectId)}/sections`, { name, displayOrder });
  return data.section;
}

export async function updateSubject(subjectId, changes) {
  const { data } = await http.patch(`/admin/subjects/${safeId(subjectId)}`, changes);
  return data.subject;
}

export async function deleteSubject(subjectId) {
  await http.delete(`/admin/subjects/${safeId(subjectId)}`);
}

export async function updateSection(sectionId, changes) {
  const { data } = await http.patch(`/admin/sections/${safeId(sectionId)}`, changes);
  return data.section;
}

export async function deleteSection(sectionId) {
  await http.delete(`/admin/sections/${safeId(sectionId)}`);
}

// Resource upload. `file` must be a PDF; the server checks the content, not just the file name.
export async function uploadResource(sectionId, { title, description, file }) {
  const form = new FormData();
  form.append('title', title);
  if (description) form.append('description', description);
  form.append('file', file);
  const { data } = await http.post(`/admin/sections/${safeId(sectionId)}/resources`, form);
  return data.resource;
}

export async function updateResource(resourceId, changes) {
  const { data } = await http.patch(`/admin/resources/${safeId(resourceId)}`, changes); // title, description, sectionId
  return data.resource;
}

// Replaces only the PDF file of an existing resource. The same PDF checks apply as for a new upload.
export async function replaceResourceFile(resourceId, file) {
  const form = new FormData();
  form.append('file', file);
  const { data } = await http.put(`/admin/resources/${safeId(resourceId)}/file`, form);
  return data.resource;
}

export async function deleteResource(resourceId) {
  await http.delete(`/admin/resources/${safeId(resourceId)}`);
}

export async function sendBroadcast({ title, message, resourceId }) {
  const { data } = await http.post('/admin/notifications', { title, message, resourceId: resourceId || null });
  return data; // { recipients }
}
