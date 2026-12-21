import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import * as c from '../controllers/academic.controller.js';

// Mounted at /api/v1. Browsing metadata is public; PDF delivery requires a signed-in user.
const router = Router();
router.get('/semesters', c.semesters);
router.get('/semesters/:semesterId/subjects', c.subjects);
router.get('/subjects/:subjectId/sections', c.sections);
router.get('/sections/:sectionId/resources', c.sectionResources);
router.get('/resources/:id', c.resourceDetail);
router.get('/search', c.search);
router.get('/resources/:id/file', authenticate, c.viewFile);
router.get('/resources/:id/download', authenticate, c.downloadFile);
export default router;
