import { Router } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorize.middleware.js';
import { env } from '../config/env.js';
import { HttpError } from '../utils/http-error.js';
import { incomingDir, ensureStorage } from '../utils/storage.js';
import * as a from '../controllers/admin.controller.js';
import * as dash from '../controllers/admin-dashboard.controller.js';
import { adminBroadcast } from '../controllers/notification.controller.js';

await ensureStorage();

// Uploads land in a private temp dir under server-generated names; content is verified before they are kept.
const upload = multer({
  storage: multer.diskStorage({ destination: incomingDir, filename: (_req, _file, cb) => cb(null, `${randomUUID()}.part`) }),
  defParamCharset: 'utf8', // browsers send UTF-8 filenames; multer defaults to latin1 and would garble them
  limits: { fileSize: env.maxPdfBytes, files: 1, fields: 10, fieldSize: 32 * 1024, parts: 12 },
  fileFilter: (_req, file, cb) => {
    const ok = file.mimetype === 'application/pdf' && /\.pdf$/i.test(file.originalname || '');
    cb(ok ? null : new HttpError(400, 'Only PDF files are allowed'), ok);
  },
}).single('file');

const router = Router();
router.use(authenticate, authorize('admin')); // everything under /api/v1/admin is admin-only
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }); // user lists and stats are never cached

router.get('/access-check', (_req, res) => res.json({ status: 'ok', message: 'Admin access granted' }));

router.post('/semesters', a.semester.create);
router.patch('/semesters/:id', a.semester.update);
router.delete('/semesters/:id', a.semester.remove);
router.post('/semesters/:semesterId/subjects', a.subject.create);
router.patch('/subjects/:id', a.subject.update);
router.delete('/subjects/:id', a.subject.remove);
router.post('/subjects/:subjectId/sections', a.section.create);
router.patch('/sections/:id', a.section.update);
router.delete('/sections/:id', a.section.remove);

router.post('/sections/:sectionId/resources', upload, a.uploadResource);
router.patch('/resources/:id', a.updateResource);
router.put('/resources/:id/file', upload, a.replaceFile);
router.delete('/resources/:id', a.deleteResource);

router.post('/notifications', adminBroadcast);

router.get('/stats/overview', dash.overview);
router.get('/stats/top-resources', dash.topResources);
router.get('/stats/activity', dash.activity);
router.get('/users', dash.listUsers);
router.patch('/users/:id', dash.updateUser);

export default router;
