import { badRequest } from '../utils/http-error.js';
import { requireUuid, cleanText, parseOrder } from '../utils/validate.js';
import { looksLikePdf } from '../utils/pdf.js';
import { safeUnlink, sanitizeFilename } from '../utils/storage.js';
import * as academic from '../services/academic.service.js';
import * as resources from '../services/resource.service.js';
import { logAudit } from '../services/audit.service.js';

const body = (req) => (req.body && typeof req.body === 'object' ? req.body : {});

function namedFields(req, { partial }) {
  const b = body(req);
  const out = {};
  if (!partial || b.name !== undefined) out.name = cleanText(b.name, 'Name', { min: 1, max: 100 });
  if (b.displayOrder !== undefined && b.displayOrder !== null) out.displayOrder = parseOrder(b.displayOrder);
  else if (!partial) out.displayOrder = null;
  if (partial && Object.keys(out).length === 0) throw badRequest('Nothing to update');
  return out;
}

// Factory for create/update/delete handlers of one hierarchy level.
function levelHandlers({ entity, parentParam, create, update, remove }) {
  return {
    create: async (req, res) => {
      const parentId = parentParam ? requireUuid(req.params[parentParam], 'parent id') : null;
      const item = parentParam ? await create(parentId, namedFields(req, { partial: false })) : await create(namedFields(req, { partial: false }));
      await logAudit(req.auth.id, `${entity}.create`, entity, item.id, { name: item.name });
      res.status(201).json({ [entity]: item });
    },
    update: async (req, res) => {
      const id = requireUuid(req.params.id, `${entity} id`);
      const item = await update(id, namedFields(req, { partial: true }));
      await logAudit(req.auth.id, `${entity}.update`, entity, id, { name: item.name });
      res.json({ [entity]: item });
    },
    remove: async (req, res) => {
      const id = requireUuid(req.params.id, `${entity} id`);
      await remove(id);
      await logAudit(req.auth.id, `${entity}.delete`, entity, id);
      res.status(204).end();
    },
  };
}

export const semester = levelHandlers({ entity: 'semester', create: academic.createSemester, update: academic.updateSemester, remove: academic.deleteSemester });
export const subject = levelHandlers({ entity: 'subject', parentParam: 'semesterId', create: academic.createSubject, update: academic.updateSubject, remove: academic.deleteSubject });
export const section = levelHandlers({ entity: 'section', parentParam: 'subjectId', create: academic.createSection, update: academic.updateSection, remove: academic.deleteSection });

// ---------- Resources ----------
async function checkedUpload(req) {
  if (!req.file) throw badRequest('A PDF file is required in the "file" field');
  if (!(await looksLikePdf(req.file.path))) throw badRequest('The uploaded file is not a valid PDF');
  return { tempPath: req.file.path, size: req.file.size, originalFilename: sanitizeFilename(req.file.originalname) };
}

export async function uploadResource(req, res) {
  try {
    const sectionId = requireUuid(req.params.sectionId, 'section id');
    const title = cleanText(body(req).title, 'Title', { min: 1, max: 255 });
    const description = cleanText(body(req).description, 'Description', { max: 5000, optional: true });
    const file = await checkedUpload(req);
    const resource = await resources.createResource({ sectionId, title, description, adminId: req.auth.id, ...file });
    await logAudit(req.auth.id, 'resource.create', 'resource', resource.id, { title, sectionId });
    res.status(201).json({ resource });
  } finally { await safeUnlink(req.file?.path); } // no-op once the file has been moved into storage
}

export async function updateResource(req, res) {
  const id = requireUuid(req.params.id, 'resource id');
  const b = body(req); const patch = {};
  if (b.title !== undefined) patch.title = cleanText(b.title, 'Title', { min: 1, max: 255 });
  if (b.description !== undefined) patch.description = cleanText(b.description, 'Description', { max: 5000, optional: true });
  if (b.sectionId !== undefined) patch.sectionId = requireUuid(b.sectionId, 'section id');
  if (!Object.keys(patch).length) throw badRequest('Nothing to update');
  const resource = await resources.updateResourceMetadata(id, patch);
  await logAudit(req.auth.id, 'resource.update', 'resource', id, { fields: Object.keys(patch) });
  res.json({ resource });
}

export async function replaceFile(req, res) {
  try {
    const id = requireUuid(req.params.id, 'resource id');
    const file = await checkedUpload(req);
    const resource = await resources.replaceResourceFile(id, file);
    await logAudit(req.auth.id, 'resource.replace_file', 'resource', id);
    res.json({ resource });
  } finally { await safeUnlink(req.file?.path); }
}

export async function deleteResource(req, res) {
  const id = requireUuid(req.params.id, 'resource id');
  await resources.deleteResource(id);
  await logAudit(req.auth.id, 'resource.delete', 'resource', id);
  res.status(204).end();
}
