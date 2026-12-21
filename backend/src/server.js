import { env } from './config/env.js';
import { pool } from './database/pool.js';
import app from './app.js';

const server = app.listen(env.port, env.host, () => console.log(`NotesHub V2 API listening on http://${env.host}:${env.port}`));
async function shutdown(signal) {
  console.log(`${signal} received. Shutting down...`);
  // Stop accepting connections, drop idle keep-alive sockets, and force-exit if requests still hang after 10 s.
  const forceExit = setTimeout(() => { console.error('Shutdown timed out; forcing exit.'); process.exit(1); }, 10_000);
  forceExit.unref();
  server.close(async () => { await pool.end(); process.exit(0); });
  server.closeIdleConnections();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
