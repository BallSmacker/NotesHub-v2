NotesHub V2 — Phase 4/5 implementation patch

Copy the backend/ directory contents into your existing project's backend/ directory.
This patch adds registration, login, refresh, logout, account recovery, current-user lookup,
JWT authentication middleware, role authorization middleware, rate limiting, and a protected
admin access-check endpoint. It keeps the existing PostgreSQL schema and uses the existing
users and refresh_tokens tables.

After applying the patch, from your project's backend directory:
  npm install
  npm test
  npm run dev

Ensure backend/.env contains JWT_ACCESS_SECRET with at least 32 bytes. Do not commit .env.

Endpoints:
POST /api/v1/auth/register { name, username, password, recoveryCode }
POST /api/v1/auth/login { username, password }
POST /api/v1/auth/refresh (refresh cookie is sent automatically by the browser)
POST /api/v1/auth/logout
POST /api/v1/auth/recover { username, recoveryCode, newPassword }
GET  /api/v1/auth/me (Authorization: Bearer <accessToken>)
GET  /api/v1/admin/access-check (admin access token only)

Security note: this is an initial implementation batch and still requires integration testing
against the user's actual database, concurrency/reuse tests for refresh rotation, and review of
frontend credential handling before Phases 4 and 5 can be marked complete. Do not expose the
admin test route as a product feature; it exists only to verify authorization.
