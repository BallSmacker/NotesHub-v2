import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { registerController, loginController, refreshController, logoutController, recoveryController } from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { pool } from '../database/pool.js';

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many attempts. Try again later.' } });

router.post('/register', authLimiter, registerController);
router.post('/login', authLimiter, loginController);
router.post('/refresh', authLimiter, refreshController);
router.post('/logout', logoutController);
router.post('/recover', authLimiter, recoveryController);
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const result = await pool.query('SELECT id, name, username, role FROM users WHERE id = $1 AND is_active = true', [req.auth.id]);
    if (!result.rowCount) return res.status(401).json({ error: 'Account unavailable' });
    return res.json({ user: result.rows[0] });
  } catch (error) { return next(error); }
});

export default router;
