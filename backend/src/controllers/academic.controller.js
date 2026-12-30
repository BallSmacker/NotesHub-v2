import { badRequest } from '../utils/http-error.js';
import { requireUuid, parsePagination, cleanText } from '../utils/validate.js';
import { getSignedFileUrl, sanitizeFilename } from '../utils/storage.js';
import * as academic from '../services/academic.service.js';
import * as resources from '../services/resource.service.js';
import { recordDownload } from '../services/student.service.js';

export const semesters = async (_req, res) => res.json({ semesters: await academic.listSemesters() });
export const subjects = async (req, res) => res.json(await academic.listSubjects(requireUuid(req.params.semesterId, 'semester id')));
export const sections = async (req, res) => res.json(await academic.listSections(requireUuid(req.params.subjectId, 'subject id')));
export const sectionResources = async (req, res) =>
  res.json(await resources.listSectionResources(requireUuid(req.params.sectionId, 'section id'), parsePagination(req.query)));
export const resourceDetail = async (req, res) => res.json({ resource: await resources.getResource(requireUuid(req.params.id, 'resource id')) });

export async function search(req, res) {
  if (typeof req.query.q !== 'string') throw badRequest('Search query "q" is required');
  const q = cleanText(req.query.q, 'Search query', { min: 2, max: 100 });
  const filters = {
    q,
    semesterId: req.query.semesterId === undefined ? null : requireUuid(req.query.semesterId, 'semester id'),
    subjectId: req.query.subjectId === undefined ? null : requireUuid(req.query.subjectId, 'subject id'),
  };
  res.json(await resources.searchResources(filters, parsePagination(req.query)));
}

// Streams a PDF from private storage. Requires authentication (applied in the router).

async function deliver(req, res, disposition) {
  const record = await resources.getResourceFileRecord(
    requireUuid(req.params.id, 'resource id'),
  );

  if (disposition === 'attachment') {
    await recordDownload(req.auth.id, record.id);
  }

  const url = getSignedFileUrl(record.storage_path, {
    attachment: disposition === 'attachment',
    filename: sanitizeFilename(record.original_filename),
  });

  res.set({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });

  return res.redirect(302, url);
}

export const viewFile = (req, res) => deliver(req, res, 'inline');
export const downloadFile = (req, res) => deliver(req, res, 'attachment');
