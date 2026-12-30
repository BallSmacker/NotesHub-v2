import { badRequest, notFound } from '../utils/http-error.js';
import { requireUuid, parsePagination, cleanText } from '../utils/validate.js';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { getSignedFileUrl, sanitizeFilename, contentDisposition } from '../utils/storage.js';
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
  });

  let upstream;
  try {
    upstream = await fetch(url);
  } catch (error) {
    console.error(`Cloudinary fetch failed [${req.id}]:`, error.message);
    throw new Error('File storage unavailable');
  }

  if (!upstream.ok || !upstream.body) {
    console.error(
      `Cloudinary returned ${upstream.status} [${req.id}] resource=${record.id}`,
    );
    throw notFound('File unavailable');
  }

  res.status(200).set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': contentDisposition(
      disposition,
      sanitizeFilename(record.original_filename),
    ),
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });

  const length = upstream.headers.get('content-length');
  if (length) res.set('Content-Length', length);

  try {
    await pipeline(Readable.fromWeb(upstream.body), res);
  } catch (error) {
    if (!res.headersSent) throw error;
    res.destroy();
  }
}

export const viewFile = (req, res) => deliver(req, res, 'inline');
export const downloadFile = (req, res) => deliver(req, res, 'attachment');
