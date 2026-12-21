import { verifyAccessToken } from '../utils/token.js';

export async function authenticate(req, res, next) {
  const header = req.get('authorization');
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Authentication required' });
  try {
    req.auth = await verifyAccessToken(header.slice(7).trim());
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired access token' });
  }
}
