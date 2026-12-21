# NotesHub V2 — Development Log

This log records implementation progress, technical changes, verification results, and outstanding work.

Only record work as completed after it has actually been performed and verified.

## Project Setup

### Completed

- Created the NotesHub V2 project structure.
- Initialized the backend Node.js project.
- Configured Express and the backend development scripts.
- Configured environment-variable loading.
- Added `.gitignore` rules for secrets and private PDF storage.
- Created `.env.example` with placeholder configuration.
- Initialized the frontend using React and Vite.
- Configured the frontend styling and supporting dependencies.

### Verification

- Backend dependencies were installed.
- Frontend dependencies were installed.
- Dependency installation reported security advisories that require review.

## Database

### Completed

- Created the PostgreSQL database `noteshub_v2`.
- Created the dedicated PostgreSQL application role `noteshub_app`.
- Verified the application database connection.
- Created the initial database schema containing 14 tables.
- Saved the schema SQL in `docs/database/schema.sql`.
- Created the corrective migration `docs/database/phase1-fixes.sql`.
- Applied the corrective migration.
- Added the `subjects.display_order` column.
- Renamed `resources.uploaded_at` to `resources.updated_at`.
- Renamed `analytics_events.event_id` to `analytics_events.event_type`.
- Added indexes for common relationships and query patterns.
- Granted the application role the required access to existing public tables.
- Verified the schema corrections and indexes.

### Database Tables

1. `users`
2. `refresh_tokens`
3. `semesters`
4. `subjects`
5. `sections`
6. `resources`
7. `bookmarks`
8. `downloads`
9. `resource_views`
10. `user_sessions`
11. `notifications`
12. `push_subscriptions`
13. `analytics_events`
14. `audit_logs`

### Deferred

- Seed data has intentionally been postponed.
- A full database backup and restore procedure has not yet been documented and tested.
- Automatic maintenance of `updated_at` requires further review.

## Backend

### Implemented

- Express server entry point.
- Environment configuration module.
- PostgreSQL connection pool.
- Helmet security middleware.
- CORS configuration using `FRONTEND_URL`.
- JSON request body limit of 1 MB.
- Root endpoint: `GET /`.
- Database health endpoint: `GET /api/v1/health`.
- Not-found fallback.
- Central error handler.
- Graceful shutdown handling for the database pool.

### Health Endpoint

Endpoint:

`GET /api/v1/health`

Expected successful response:

```json
{
  "status": "ok",
  "database": "connected"
}
```

The endpoint checks database connectivity by executing `SELECT 1`.

### Not Yet Implemented

- User registration and login.
- Password hashing and account recovery.
- JWT access-token management.
- Refresh-token rotation and revocation.
- Authentication and authorization middleware.
- Academic hierarchy APIs.
- Resource management APIs.
- Secure PDF upload and download APIs.
- Search and bookmarks.
- Notifications.
- Administrative analytics.
- Application-level audit logging.
- Automated backend tests.

## Frontend

### Existing Foundation

- React and Vite application.
- Tailwind CSS.
- React Router.
- Axios.
- Lucide React.
- Motion.
- Recharts.

### Not Yet Completed

- Full responsive application interface.
- Authentication screens and integration.
- Academic hierarchy navigation.
- Resource listing and preview screens.
- Bookmark and download flows.
- Administrative interface.
- API integration and error handling.
- Frontend tests and accessibility review.

## Documentation

### Created or Planned

- `docs/architecture.md`
- `docs/database.md`
- `docs/api.md`
- `docs/security.md`
- `docs/decisions.md`
- `docs/development-log.md`
- `docs/content-log.md`

Verify each file exists and contains its intended content before considering the documentation phase complete.

## Dependency Security

Dependency installation reported security advisories.

- Review the affected packages and severity.
- Determine whether the findings affect production dependencies.
- Apply compatible updates and test the application.
- Do not run `npm audit fix --force` without reviewing potentially breaking changes.

## Current Project Stage

The database foundation and basic backend server are established.

The project is still in its foundation and documentation stage. Authentication, authorization, academic resource APIs, secure file delivery, and the complete frontend remain outstanding.

## Next Steps

1. Finish and verify the documentation.
2. Review database schema consistency and security requirements.
3. Finalize architectural decisions.
4. Implement and test authentication.
5. Implement backend authorization.
6. Build academic hierarchy and resource APIs.
7. Implement secure PDF handling.
8. Implement user features and administrative operations.
9. Complete frontend integration and testing.
10. Evaluate deployment options within the ₹0 budget.

Update this log after each significant verified milestone.

## Verified milestone — Authentication and authorization foundation

Status update: 2026-11-26

### Implemented
- Registration and login with password hashing and verification.
- JWT access-token authentication.
- Refresh-token rotation, revocation, and replay handling.
- Logout and account recovery.
- Role-based authorization middleware and admin access-check endpoint.
- Rate limiting on registration, login, refresh, and recovery.
- Refresh-token cookie configured as HttpOnly and scoped to `/api/v1/auth`.

### Verification
- Automated test suite: 14 tests passed, 0 failed.
- Automated coverage includes input validation, password handling, and authentication/authorization middleware behavior.
- Manual checks covered registration, login, refresh rotation and replay, logout, account recovery, role rejection, and rate limiting.
- Refresh-cookie creation and clearing use matching paths.

### Remaining limitations
The automated suite does not yet provide full authentication-service integration coverage. Academic hierarchy/resource APIs, private PDF delivery, resource ownership checks, and production hardening remain outstanding.

Documentation updated: `docs/api.md` and `docs/security.md`.

## Verified milestone — Phases 6–8 (academic APIs, private PDFs, student features)

Status update: 2026-12-20

### Implemented
- Database-driven hierarchy APIs (semesters → subjects → sections → resources), resource detail, paginated search, admin CRUD with audit logging.
- Private PDF upload/replace/delete/delivery with content validation and path-traversal protection.
- Bookmarks, download history, view tracking, user sessions, leaderboard with opt-out.
- Migration `docs/database/phase6-8-migration.sql`.

### Verification
- Unit tests: 14 passed (unchanged).
- Integration tests (`npm run test:integration`, real PostgreSQL 16 built from `schema.sql` + `phase1-fixes.sql` + the new migration): 16 passed.
- Not yet verified: the migration and APIs against the owner's actual local `noteshub_v2` database, and a real browser PDF flow (no frontend integration yet).

### Next
Phase 9 (notifications), then Phase 10/11 (admin dashboard, audit/reliability), then Phase 12 frontend integration.

## Verified milestone — Phase 9 (notifications)

Status update: 2026-12-20

- Implemented: user notification list/count/read/read-all/delete; admin broadcast to active users (audited); push-subscription storage (validated, de-duplicated under concurrency, capped at 10 per user, token never returned).
- Verification: 14 unit tests passed; 20 integration tests passed (4 new) on PostgreSQL 16 built from the project SQL.
- Not implemented: actually sending push messages (needs VAPID/FCM credentials and HTTPS). Not verified against the owner's local database yet.

## Verified milestone — Phases 10 and 11 (admin dashboard APIs, reliability)

Status update: 2026-12-20

- Implemented (Phase 11): per-request account check in `authenticate` with database role; user deactivation revokes refresh tokens; request ids; path-redacting error logger; 503 for storage failures; graceful shutdown timeout.
- Implemented (Phase 10): `GET /admin/stats/overview|top-resources|activity`; `GET /admin/users`; `PATCH /admin/users/:id` (role/status) with self-lockout protection, serialised last-admin protection and audit entries.
- Verification: 19 unit tests passed (5 new); 31 integration tests passed (11 new) on PostgreSQL 16 built from the project SQL. The new safeguards were mutation-checked: reverting `authenticate` or removing the in-transaction actor check makes the relevant tests fail.
- No database migration. Not verified against the owner's local `noteshub_v2` database or in a browser.
- Not done: HTTP access log, `unhandledRejection` handler, audit-log read endpoint, orphan-file sweep.

## Milestone — Phase 12 foundation (frontend plumbing for a separate designer)

Status update: 2026-12-21

- Built: API layer for every backend endpoint (`src/api/`), sign-in state and restore-on-load (`src/auth/`), route table with guards, all routes as working placeholder pages, shared loading/error/empty components, Vite `/api` proxy, Tailwind wired up. Starter demo removed.
- Backend fix found during frontend work: refresh shared the login limiter (10 per 15 minutes per IP), which would lock out campus networks. Proven by an integration test (refresh attempt 11 returned 429 before the fix), then fixed with a separate limit.
- Verification: 19 backend unit and 33 integration tests pass on PostgreSQL 16 built from the project SQL. Frontend: 9 API-layer unit tests pass (concurrent refresh, retry-once, failed refresh, wrong password, error mapping, network failure, sign-out, bearer rules), two of which were mutation-checked. Production build succeeds, lint shows 0 warnings. Backend and Vite run together: public data, registration cookie, refresh rotation, protected 401 and 200, deep links, sign-out.
- Not verified: screens in a browser; StrictMode behaviour in the real browser; the production hosting setup.
- Not done: reading-time and session tracking, notification badge, admin charts, admin editing and upload screens, push, PWA.
- Handoff: `docs/frontend.md`.

- Follow-up: sign-in now counts only failed attempts (integration test proves 12 successful sign-ins pass while guessing is still limited). Suites: 19 unit, 34 integration.
