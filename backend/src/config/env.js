import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const dbConfigured = Boolean(
  process.env.DB_HOST &&
  process.env.DB_PORT &&
  process.env.DB_NAME &&
  process.env.DB_USER &&
  process.env.DB_PASSWORD,
);

let jwtAccessSecret = process.env.JWT_ACCESS_SECRET;
if (!jwtAccessSecret) {
  jwtAccessSecret = randomBytes(32).toString('hex');
  console.warn('[AI Studio] JWT_ACCESS_SECRET not set — using ephemeral in-memory secret for this session.');
} else if (Buffer.byteLength(jwtAccessSecret, 'utf8') < 32) {
  throw new Error('JWT_ACCESS_SECRET must be at least 32 bytes long');
}

export const env = {
  port: Number(process.env.PORT || 3000),
  host: '0.0.0.0',
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  dbConfigured: true,
  jwtAccessSecret,
  accessTokenTtl: '15m',
  refreshTokenDays: 30,
  trustProxy: process.env.TRUST_PROXY !== undefined && process.env.TRUST_PROXY !== '' ? Number(process.env.TRUST_PROXY) : 1,
  // Private PDF storage. Never inside a publicly served directory.
  storageDir: path.resolve(backendRoot, process.env.STORAGE_DIR || 'storage/pdfs'),
  maxPdfBytes: Math.round(Number(process.env.MAX_PDF_SIZE_MB || 25) * 1024 * 1024),
  dbConfigured,
  database: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    name: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  },
};
