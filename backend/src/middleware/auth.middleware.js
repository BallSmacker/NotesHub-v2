import { verifyAccessToken } from '../utils/token.js';
import { isUuid } from '../utils/validate.js';
import { pool } from '../database/pool.js';

async function findUser(id) {
  const { rows } = await pool.query('SELECT role, is_active FROM users WHERE id = $1', [id]);
  return rows[0] ?? null;
}

// The JWT proves who the caller is; the database decides whether they may still act and in what role.
// One primary-key lookup per request means deactivation and role changes apply immediately instead of
// after the access token expires. `lookup` is injectable so the middleware can be unit tested without a database.
export function createAuthenticate(lookup = findUser) {
  return async function authenticate(req, res, next) {
    const header = req.get('authorization');
    if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Authentication required' });
    let claims;
    try {
      claims = await verifyAccessToken(header.slice(7).trim());
    } catch {
      return res.status(401).json({ error: 'Invalid or expired access token' });
    }
    if (!isUuid(claims.id)) return res.status(401).json({ error: 'Invalid or expired access token' });
    try {
      const user = await lookup(claims.id);
      if (!user || !user.is_active) return res.status(401).json({ error: 'Account unavailable' });
      req.auth = { id: claims.id, role: user.role }; // role comes from the database, not from the token
      return next();
    } catch (error) {
      return next(error); // a database failure is a 500, never a misleading 401
    }
  };
}

export const authenticate = createAuthenticate();
