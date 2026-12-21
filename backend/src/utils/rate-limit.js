import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

// Extract client IP safely behind reverse proxies (supports RFC 7239 Forwarded header,
// Express trust-proxy req.ip / X-Forwarded-For, and IPv6 subnet normalization).
function extractClientIp(req) {
  const forwarded = req.headers?.forwarded;
  if (typeof forwarded === 'string') {
    const match = forwarded.match(/for=(?:"?\[?([^;\],"\s]+)\]?"?)/i);
    if (match?.[1]) return match[1];
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function createRateLimiter(options) {
  return rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => ipKeyGenerator(extractClientIp(req)),
    validate: { forwardedHeader: false },
    ...options,
  });
}
