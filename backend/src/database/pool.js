import pg from 'pg';
import { env } from '../config/env.js';

const { Pool } = pg;

const CONNECTION_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  '57P01',
  '57P02',
  '57P03',
]);

function isConnectionError(error) {
  if (!error) return false;
  if (CONNECTION_ERROR_CODES.has(error.code)) return true;
  const msg = String(error.message || '');
  return msg.includes('Connection terminated') || msg.includes('timeout expired');
}

const emptyResult = async () => ({ rows: [], rowCount: 0 });
const mockClient = { query: emptyResult, release: () => {} };

let usingMock = !env.dbConfigured;
let warned = false;
let realPool = null;

function activateMock(reason) {
  usingMock = true;
  if (!warned) {
    warned = true;
    console.warn(`[AI Studio] PostgreSQL not connected (${reason}) — mock active`);
  }
}

if (usingMock) {
  activateMock('not configured');
} else {
  try {
    realPool = new Pool({
      host: env.database.host,
      port: env.database.port,
      database: env.database.name,
      user: env.database.user,
      password: env.database.password,
      ssl: { rejectUnauthorized: true },
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
    realPool.on('error', (error) => {
      if (isConnectionError(error)) activateMock(error.code || 'pool error');
      else console.error('Unexpected PostgreSQL pool error:', error.message);
    });
    // Probe once at startup so pool.isMock is accurate before the first user request.
    realPool.query('SELECT 1').catch((error) => {
  console.error('[PostgreSQL] Startup probe failed:', {
    code: error.code || 'NO_CODE',
    message: error.message,
  });

  if (isConnectionError(error)) {
    activateMock(error.code || 'unreachable');
  }
});
  } catch {
    activateMock('init failed');
  }
}

export const pool = {
  get isMock() {
    return usingMock;
  },
  async query(...args) {
    if (usingMock || !realPool) return emptyResult();
    try {
      return await realPool.query(...args);
    } catch (error) {
      if (isConnectionError(error)) {
        activateMock(error.code || 'unreachable');
        return emptyResult();
      }
      throw error;
    }
  },
  async connect() {
    if (usingMock || !realPool) return mockClient;
    try {
      return await realPool.connect();
    } catch (error) {
      if (isConnectionError(error)) {
        activateMock(error.code || 'unreachable');
        return mockClient;
      }
      throw error;
    }
  },
  async end() {
    if (realPool) await realPool.end();
  },
  on(event, handler) {
    if (realPool) realPool.on(event, handler);
  },
};
