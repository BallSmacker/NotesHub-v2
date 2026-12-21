import { pool } from '../database/pool.js';
import { notFound, conflict } from '../utils/http-error.js';

const uniqueViolation = (e, msg) => { if (e.code === '23505') throw conflict(msg); throw e; };

const semester = (r) => ({ id: r.id, name: r.name, displayOrder: r.display_order, subjectCount: r.subject_count });
const subject = (r) => ({ id: r.id, semesterId: r.semester_id, name: r.name, displayOrder: r.display_order, sectionCount: r.section_count });
const section = (r) => ({ id: r.id, subjectId: r.subject_id, name: r.name, displayOrder: r.display_order, resourceCount: r.resource_count });

// ---------- Public reads ----------
export async function listSemesters() {
  const { rows } = await pool.query(
    `SELECT s.id, s.name, s.display_order,
            (SELECT COUNT(*)::int FROM subjects x WHERE x.semester_id = s.id) AS subject_count
     FROM semesters s ORDER BY s.display_order, s.name`);
  return rows.map(semester);
}

export async function listSubjects(semesterId) {
  const parent = await pool.query('SELECT id, name FROM semesters WHERE id = $1', [semesterId]);
  if (!parent.rowCount) throw notFound('Semester not found');
  const { rows } = await pool.query(
    `SELECT s.id, s.semester_id, s.name, s.display_order,
            (SELECT COUNT(*)::int FROM sections x WHERE x.subject_id = s.id) AS section_count
     FROM subjects s WHERE s.semester_id = $1 ORDER BY s.display_order, s.name`, [semesterId]);
  return { semester: { id: parent.rows[0].id, name: parent.rows[0].name }, subjects: rows.map(subject) };
}

export async function listSections(subjectId) {
  const parent = await pool.query(
    `SELECT sub.id, sub.name, sub.semester_id, sem.name AS semester_name
     FROM subjects sub JOIN semesters sem ON sem.id = sub.semester_id WHERE sub.id = $1`, [subjectId]);
  if (!parent.rowCount) throw notFound('Subject not found');
  const p = parent.rows[0];
  const { rows } = await pool.query(
    `SELECT s.id, s.subject_id, s.name, s.display_order,
            (SELECT COUNT(*)::int FROM resources r WHERE r.section_id = s.id) AS resource_count
     FROM sections s WHERE s.subject_id = $1 ORDER BY s.display_order, s.name`, [subjectId]);
  return {
    subject: { id: p.id, name: p.name, semesterId: p.semester_id, semesterName: p.semester_name },
    sections: rows.map(section),
  };
}

// ---------- Admin writes ----------
export async function createSemester({ name, displayOrder }) {
  try {
    const { rows } = await pool.query(
      `INSERT INTO semesters (name, display_order)
       VALUES ($1, COALESCE($2, (SELECT COALESCE(MAX(display_order), 0) + 1 FROM semesters)))
       RETURNING id, name, display_order, 0 AS subject_count`, [name, displayOrder]);
    return semester(rows[0]);
  } catch (e) { return uniqueViolation(e, 'A semester with this name already exists'); }
}

export async function createSubject(semesterId, { name, displayOrder }) {
  if (!(await pool.query('SELECT 1 FROM semesters WHERE id = $1', [semesterId])).rowCount) throw notFound('Semester not found');
  try {
    const { rows } = await pool.query(
      `INSERT INTO subjects (semester_id, name, display_order)
       VALUES ($1, $2, COALESCE($3, (SELECT COALESCE(MAX(display_order), 0) + 1 FROM subjects WHERE semester_id = $1)))
       RETURNING id, semester_id, name, display_order, 0 AS section_count`, [semesterId, name, displayOrder]);
    return subject(rows[0]);
  } catch (e) { return uniqueViolation(e, 'A subject with this name already exists in this semester'); }
}

export async function createSection(subjectId, { name, displayOrder }) {
  if (!(await pool.query('SELECT 1 FROM subjects WHERE id = $1', [subjectId])).rowCount) throw notFound('Subject not found');
  try {
    const { rows } = await pool.query(
      `INSERT INTO sections (subject_id, name, display_order)
       VALUES ($1, $2, COALESCE($3, (SELECT COALESCE(MAX(display_order), 0) + 1 FROM sections WHERE subject_id = $1)))
       RETURNING id, subject_id, name, display_order, 0 AS resource_count`, [subjectId, name, displayOrder]);
    return section(rows[0]);
  } catch (e) { return uniqueViolation(e, 'A section with this name already exists in this subject'); }
}

// Partial update of name and/or displayOrder. `table` is an internal constant, never user input.
async function updateNamed(table, id, patch, label, dupMessage, mapper) {
  const sets = []; const values = [id];
  if (patch.name !== undefined) { values.push(patch.name); sets.push(`name = $${values.length}`); }
  if (patch.displayOrder !== undefined) { values.push(patch.displayOrder); sets.push(`display_order = $${values.length}`); }
  try {
    const { rows } = await pool.query(
      `UPDATE ${table} SET ${sets.join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`, values);
    if (!rows.length) throw notFound(`${label} not found`);
    return mapper(rows[0]);
  } catch (e) { return uniqueViolation(e, dupMessage); }
}
export const updateSemester = (id, p) => updateNamed('semesters', id, p, 'Semester', 'A semester with this name already exists', semester);
export const updateSubject = (id, p) => updateNamed('subjects', id, p, 'Subject', 'A subject with this name already exists in this semester', subject);
export const updateSection = (id, p) => updateNamed('sections', id, p, 'Section', 'A section with this name already exists in this subject', section);

// Deletion is refused while children exist, so stored PDFs are never orphaned by a cascade.
async function deleteIfEmpty(table, childTable, fk, id, label, childLabel) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const exists = await client.query(`SELECT 1 FROM ${table} WHERE id = $1 FOR UPDATE`, [id]);
    if (!exists.rowCount) throw notFound(`${label} not found`);
    const kids = await client.query(`SELECT 1 FROM ${childTable} WHERE ${fk} = $1 LIMIT 1`, [id]);
    if (kids.rowCount) throw conflict(`${label} still contains ${childLabel}. Remove them first.`);
    await client.query(`DELETE FROM ${table} WHERE id = $1`, [id]);
    await client.query('COMMIT');
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch { /* ignore */ }
    throw e;
  } finally { client.release(); }
}
export const deleteSemester = (id) => deleteIfEmpty('semesters', 'subjects', 'semester_id', id, 'Semester', 'subjects');
export const deleteSubject = (id) => deleteIfEmpty('subjects', 'sections', 'subject_id', id, 'Subject', 'sections');
export const deleteSection = (id) => deleteIfEmpty('sections', 'resources', 'section_id', id, 'Section', 'resources');
