import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { registerController, loginController, refreshController, logoutController, recoveryController } from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { pool } from '../database/pool.js';

const router = Router();
// Refresh runs on every page load and roughly every 15 minutes per signed-in user. Its safety comes from the 256-bit
// refresh token, not from the password limiter, so it gets its own, much higher limit.
const refreshLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many requests. Try again later.' } });
// Login counts only failed attempts: a successful sign-in never uses up the budget, so people who sign in often
// (several devices, a shared network) are not locked out, while password guessing is still limited.
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many failed sign-in attempts. Try again later.' } });
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many attempts. Try again later.' } });

router.post('/register', authLimiter, registerController);
router.post('/login', loginLimiter, loginController);
router.post('/refresh', refreshLimiter, refreshController);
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
