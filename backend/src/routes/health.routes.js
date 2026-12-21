import { Router } from 'express';
import { pool } from '../database/pool.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    await pool.query('SELECT 1');

    res.status(200).json({
      status: 'ok',
      database: pool.isMock ? 'mocked' : 'connected',
    });
  } catch (error) {
    next(error);
  }
});

export default router;
