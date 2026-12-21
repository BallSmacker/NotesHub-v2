import { pool } from '../database/pool.js';
import { logError } from '../utils/logger.js';

// Records an admin action. Never stores credentials, tokens, or filesystem paths in metadata.
export async function logAudit(adminUserId, action, entityType, entityId, metadata = null) {
  try {
    await pool.query(
      'INSERT INTO audit_logs (admin_user_id, action, entity_type, entity_id, metadata) VALUES ($1, $2, $3, $4, $5)',
      [adminUserId, action, entityType, entityId, metadata ? JSON.stringify(metadata) : null],
    );
  } catch (error) {
    logError(null, 'Audit log write failed', error);
  }
}
