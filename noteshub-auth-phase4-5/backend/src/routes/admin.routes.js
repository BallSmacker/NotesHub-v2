import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorize.middleware.js';

const router = Router();
router.get('/access-check', authenticate, authorize('admin'), (_req, res) => {
  res.json({ status: 'ok', message: 'Admin access granted' });
});
export default router;
