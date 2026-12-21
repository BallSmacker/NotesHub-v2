import { randomUUID } from 'node:crypto';
import { pool } from '../database/pool.js';
import { notFound } from '../utils/http-error.js';
import { escapeLike, paginationMeta } from '../utils/validate.js';
import { commitUpload, removeStored } from '../utils/storage.js';

// Shared SELECT so every endpoint returns the same public shape. storage_path/uploaded_by are never selected.
export const RESOURCE_COLUMNS = `r.id, r.title, r.description, r.file_size, r.mime_type, r.created_at, r.updated_at,
  sec.id AS section_id, sec.name AS section_name, sub.id AS subject_id, sub.name AS subject_name,
  sem.id AS semester_id, sem.name AS semester_name`;
export const RESOURCE_JOINS = `FROM resources r
  JOIN sections sec ON sec.id = r.section_id
  JOIN subjects sub ON sub.id = sec.subject_id
  JOIN semesters sem ON sem.id = sub.semester_id`;

export const mapResource = (r) => ({
  id: r.id,
  title: r.title,
  description: r.description,
  fileSize: Number(r.file_size),
  mimeType: r.mime_type,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  section: { id: r.section_id, name: r.section_name },
  subject: { id: r.subject_id, name: r.subject_name },
  semester: { id: r.semester_id, name: r.semester_name },
});

export async function listSectionResources(sectionId, pg) {
  const parent = await pool.query(
    `SELECT sec.id, sec.name, sec.subject_id, sub.name AS subject_name
     FROM sections sec JOIN subjects sub ON sub.id = sec.subject_id WHERE sec.id = $1`, [sectionId]);
  if (!parent.rowCount) throw notFound('Section not found');
  const [rows, total] = await Promise.all([
    pool.query(`SELECT ${RESOURCE_COLUMNS} ${RESOURCE_JOINS} WHERE r.section_id = $1
                ORDER BY r.created_at DESC, r.id LIMIT $2 OFFSET $3`, [sectionId, pg.limit, pg.offset]),
    pool.query('SELECT COUNT(*)::int AS n FROM resources WHERE section_id = $1', [sectionId]),
  ]);
  const p = parent.rows[0];
  return {
    section: { id: p.id, name: p.name, subjectId: p.subject_id, subjectName: p.subject_name },
    resources: rows.rows.map(mapResource),
    pagination: paginationMeta(pg, total.rows[0].n),
  };
}

export async function getResource(id) {
  const { rows } = await pool.query(`SELECT ${RESOURCE_COLUMNS} ${RESOURCE_JOINS} WHERE r.id = $1`, [id]);
  if (!rows.length) throw notFound('Resource not found');
  return mapResource(rows[0]);
}

// Every whitespace-separated term (max 5) must match title, description, section name or subject name.
export async function searchResources({ q, semesterId, subjectId }, pg) {
  const terms = q.split(/\s+/).filter(Boolean).slice(0, 5).map((t) => `%${escapeLike(t)}%`);
  const params = []; const where = [];
  for (const t of terms) {
    params.push(t); const i = params.length;
    where.push(`(r.title ILIKE $${i} OR r.description ILIKE $${i} OR sec.name ILIKE $${i} OR sub.name ILIKE $${i})`);
  }
  if (semesterId) { params.push(semesterId); where.push(`sem.id = $${params.length}`); }
  if (subjectId) { params.push(subjectId); where.push(`sub.id = $${params.length}`); }
  const whereSql = where.join(' AND ');
  params.push(`%${escapeLike(q)}%`); const titleIdx = params.length;
  const listParams = [...params, pg.limit, pg.offset];
  const [rows, total] = await Promise.all([
    pool.query(`SELECT ${RESOURCE_COLUMNS} ${RESOURCE_JOINS} WHERE ${whereSql}
                ORDER BY (r.title ILIKE $${titleIdx}) DESC, r.created_at DESC, r.id
                LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`, listParams),
    pool.query(`SELECT COUNT(*)::int AS n ${RESOURCE_JOINS} WHERE ${whereSql}`, params.slice(0, params.length - 1)),
  ]);
  return { resources: rows.rows.map(mapResource), pagination: paginationMeta(pg, total.rows[0].n) };
}

// ---------- Admin: create / update / replace file / delete ----------
export async function createResource({ sectionId, title, description, tempPath, originalFilename, size, adminId }) {
  if (!(await pool.query('SELECT 1 FROM sections WHERE id = $1', [sectionId])).rowCount) throw notFound('Section not found');
  const key = `${randomUUID()}.pdf`;
  await commitUpload(tempPath, key);
  try {
    const { rows } = await pool.query(
      `INSERT INTO resources (section_id, title, description, original_filename, storage_path, file_size, mime_type, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6, 'application/pdf', $7) RETURNING id`,
      [sectionId, title, description, originalFilename, key, size, adminId]);
    return getResource(rows[0].id);
  } catch (e) {
    await removeStored(key); // keep DB and disk consistent
    throw e;
  }
}

export async function updateResourceMetadata(id, patch) {
  const sets = []; const values = [id];
  for (const [field, column] of [['title', 'title'], ['description', 'description'], ['sectionId', 'section_id']]) {
    if (patch[field] !== undefined) { values.push(patch[field]); sets.push(`${column} = $${values.length}`); }
  }
  try {
    const { rowCount } = await pool.query(`UPDATE resources SET ${sets.join(', ')}, updated_at = now() WHERE id = $1`, values);
    if (!rowCount) throw notFound('Resource not found');
  } catch (e) {
    if (e.code === '23503') throw notFound('Section not found');
    throw e;
  }
  return getResource(id);
}

export async function replaceResourceFile(id, { tempPath, originalFilename, size }) {
  const existing = await pool.query('SELECT storage_path FROM resources WHERE id = $1', [id]);
  if (!existing.rowCount) throw notFound('Resource not found');
  const oldKey = existing.rows[0].storage_path;
  const newKey = `${randomUUID()}.pdf`;
  await commitUpload(tempPath, newKey);
  try {
    await pool.query(
      `UPDATE resources SET storage_path = $2, original_filename = $3, file_size = $4, updated_at = now() WHERE id = $1`,
      [id, newKey, originalFilename, size]);
  } catch (e) { await removeStored(newKey); throw e; }
  await removeStored(oldKey); // old file removed only after the DB points at the new one
  return getResource(id);
}

export async function deleteResource(id) {
  const { rows } = await pool.query('DELETE FROM resources WHERE id = $1 RETURNING storage_path', [id]);
  if (!rows.length) throw notFound('Resource not found');
  await removeStored(rows[0].storage_path); // after the row is gone; a failure only leaves an orphan file, never a dangling row
}

// Internal: file location for delivery. Callers must never return this to clients.
export async function getResourceFileRecord(id) {
  const { rows } = await pool.query('SELECT id, storage_path, original_filename, file_size FROM resources WHERE id = $1', [id]);
  if (!rows.length) throw notFound('Resource not found');
  return rows[0];
}
