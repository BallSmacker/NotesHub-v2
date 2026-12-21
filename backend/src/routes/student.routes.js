import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import * as c from '../controllers/student.controller.js';
import * as n from '../controllers/notification.controller.js';

// Mounted at /api/v1. Every route is scoped to the authenticated user's own records (req.auth.id).
const router = Router();
router.use('/me', authenticate);
router.use('/leaderboard', authenticate);

router.get('/me/bookmarks', c.bookmarks);
router.put('/me/bookmarks/:resourceId', c.putBookmark);
router.delete('/me/bookmarks/:resourceId', c.deleteBookmark);
router.get('/me/downloads', c.downloads);
router.get('/me/views', c.views);
router.post('/me/views', c.startView);
router.patch('/me/views/:id', c.updateView);
router.post('/me/sessions', c.startSession);
router.post('/me/sessions/:id/heartbeat', c.heartbeat);
router.post('/me/sessions/:id/end', c.endSession);
router.get('/me/preferences', c.getPreferences);
router.patch('/me/preferences', c.patchPreferences);
router.get('/leaderboard', c.leaderboard);

router.get('/me/notifications', n.list);
router.get('/me/notifications/unread-count', n.count);
router.post('/me/notifications/read-all', n.readAll);
router.patch('/me/notifications/:id/read', n.read);
router.delete('/me/notifications/:id', n.remove);
router.get('/me/push-subscriptions', n.listPush);
router.post('/me/push-subscriptions', n.savePush);
router.delete('/me/push-subscriptions/:id', n.removePush);
export default router;
