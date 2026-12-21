import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import multer from 'multer';
import { createRateLimiter } from './utils/rate-limit.js';
import { env } from './config/env.js';
import healthRouter from './routes/health.routes.js';
import authRouter from './routes/auth.routes.js';
import adminRouter from './routes/admin.routes.js';
import academicRouter from './routes/academic.routes.js';
import studentRouter from './routes/student.routes.js';
import { requestId } from './middleware/request-id.middleware.js';
import { logError } from './utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDist = path.resolve(__dirname, '..', '..', 'dist');
const frontendIndex = path.join(frontendDist, 'index.html');
const hasFrontendBuild = fs.existsSync(frontendIndex);

// Filesystem failures that mean "storage is unhealthy" rather than "the request is wrong". (Serving a missing file
// handles ENOENT itself and answers 404, so an ENOENT reaching here means the storage directory is missing.)
const STORAGE_ERROR_CODES = new Set(['ENOENT', 'ENOSPC', 'EDQUOT', 'EACCES', 'EPERM', 'EROFS', 'EIO', 'EMFILE', 'ENFILE', 'EXDEV']);

const app = express();
app.disable('x-powered-by');
if (env.trustProxy) app.set('trust proxy', env.trustProxy);
app.use(requestId);
app.use(helmet({
  contentSecurityPolicy: false,
  frameguard: false,
  crossOriginEmbedderPolicy: false,
}));
app.use(cors({ origin: env.frontendUrl, credentials: true, exposedHeaders: ['Content-Disposition', 'X-Request-Id'] }));
app.use(express.json({ limit: '1mb' }));

// Generous global limiter (campus NATs share IPs); auth routes keep their own stricter limiter.
app.use('/api/', createRateLimiter({ windowMs: 15 * 60 * 1000, limit: 1000, message: { error: 'Too many requests. Try again later.' } }));

app.use('/api/v1/health', healthRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/admin', adminRouter);
app.use('/api/v1', academicRouter);
app.use('/api/v1', studentRouter);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Route not found' }));

if (hasFrontendBuild) {
  app.use(express.static(frontendDist));
  app.use((req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') {
      return res.sendFile(frontendIndex);
    }
    return next();
  });
} else {
  app.get('/', (_req, res) => res.json({ name: 'NotesHub V2 API', status: 'running' }));
}
app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));

app.use((error, req, res, _next) => {
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) return res.status(400).json({ error: 'Invalid JSON body' });
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: `File exceeds the ${Math.round(env.maxPdfBytes / 1024 / 1024)} MB limit` });
    return res.status(400).json({ error: 'Invalid upload' });
  }
  if (error.expose && error.status) return res.status(error.status).json({ error: error.message });
  logError(req, 'API error', error);
  if (STORAGE_ERROR_CODES.has(error.code)) return res.status(503).json({ error: 'File storage is temporarily unavailable', requestId: req.id });
  return res.status(500).json({ error: 'Internal server error', requestId: req.id });
});

export default app;
