import { randomUUID } from 'node:crypto';

// Every request gets a server-generated id (client-supplied ids are ignored so logs cannot be spoofed).
// It is returned in the X-Request-Id header and appears in server error logs, so a user can report it.
export function requestId(req, res, next) {
  req.id = randomUUID();
  res.set('X-Request-Id', req.id);
  next();
}
