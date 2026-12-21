import { http, safeId } from './http.js';

// Public browsing. Responses use the shapes documented in docs/api.md.
export async function listSemesters() {
  const { data } = await http.get('/semesters');
  return data.semesters;
}

export async function listSubjects(semesterId) {
  const { data } = await http.get(`/semesters/${safeId(semesterId)}/subjects`);
  return data; // { semester, subjects }
}

export async function listSections(subjectId) {
  const { data } = await http.get(`/subjects/${safeId(subjectId)}/sections`);
  return data; // { subject, sections }
}

export async function listResources(sectionId, { page, limit } = {}) {
  const { data } = await http.get(`/sections/${safeId(sectionId)}/resources`, { params: { page, limit } });
  return data; // { section, resources, pagination }
}

export async function getResource(resourceId) {
  const { data } = await http.get(`/resources/${safeId(resourceId)}`);
  return data.resource;
}

export async function search({ q, semesterId, subjectId, page, limit }) {
  const { data } = await http.get('/search', { params: { q, semesterId, subjectId, page, limit } });
  return data; // { resources, pagination }
}
