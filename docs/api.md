# NotesHub V2 — API Documentation

## 1. Overview

- Development base URL: `http://localhost:5000`
- API prefix: `/api/v1`
- Request format: JSON
- Database: PostgreSQL
- Authentication: JWT access token and refresh-token cookie
- Roles: `user`, `admin`

## 2. Implemented Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | Confirm the API server is running |
| GET | `/api/v1/health` | Check server and database connectivity |
| POST | `/api/v1/auth/register` | Register an account |
| POST | `/api/v1/auth/login` | Authenticate an account |
| POST | `/api/v1/auth/refresh` | Refresh access credentials and rotate the refresh token |
| POST | `/api/v1/auth/logout` | Revoke the current refresh-token session |
| POST | `/api/v1/auth/recover` | Recover an account using its recovery code |
| GET | `/api/v1/auth/me` | Retrieve the authenticated user's profile |
| GET | `/api/v1/admin/access-check` | Verify administrator access |

### Health endpoint

`GET /api/v1/health` checks database connectivity.

Successful response:

```json
{
  "status": "ok",
  "database": "connected"
}
```

### Authentication

Protected endpoints use the header:

`Authorization: Bearer <access-token>`

The refresh token is stored in an HttpOnly cookie named `noteshub_refresh`, scoped to `/api/v1/auth`. In production, the cookie is configured with the Secure flag.

The refresh endpoint rotates refresh tokens. Reuse of a revoked refresh token triggers revocation of the user's other active refresh sessions.

### Account recovery

`POST /api/v1/auth/recover` accepts the account username, recovery code, and replacement password. Recovery codes are stored as hashes. Successful recovery revokes active refresh-token sessions.

### Authorization

- Missing authentication: HTTP 401
- Invalid or expired access token: HTTP 401
- Authenticated user without the required role: HTTP 403
- Duplicate username: HTTP 409
- Invalid request or recovery details: HTTP 400
- Rate limit exceeded: HTTP 429

Authentication endpoints for registration, login, refresh, and recovery use rate limiting.

## 3. Server Configuration

- JSON body limit: 1 MB
- CORS origin: configured using `FRONTEND_URL`
- Security headers: Helmet
- Unknown routes: 404 fallback
- Central Express error handler: configured

## 4. Planned Endpoints

The following application features remain to be implemented:

- Academic hierarchy: semesters, subjects, and sections
- Resource listing, search, and metadata
- Private PDF upload and authorized delivery
- Bookmarks, download history, and resource views
- Notifications and push subscriptions
- Administrative resource management and analytics APIs
- Application-level audit and operational APIs

These are planned features, not currently available API contracts.

## 5. Testing Status

Automated tests currently cover authentication input validation, password hashing and verification, and authentication/authorization middleware behavior.

Manual checks have also verified registration, login, refresh-token rotation and replay handling, logout, account recovery, role rejection, and rate limiting.

The automated suite does not yet provide full end-to-end integration coverage. Production error behavior, broader security cases, and future endpoints require additional tests.

Update this document whenever an endpoint or its contract changes.

## 3. Academic hierarchy and resources (Phase 6) — implemented and integration-tested

Errors use `{ "error": "message" }`. Identifiers are UUIDs (invalid → 400, unknown → 404). List endpoints accept `page` (default 1) and `limit` (default 20, max 50); out-of-range values return 400. Paginated responses include `pagination: { page, limit, total, totalPages }`.

**Public (no login) — metadata only.** Responses never include storage paths, uploader IDs, or original filenames.

| Method | Endpoint | Returns |
|---|---|---|
| GET | `/api/v1/semesters` | `{ semesters: [{ id, name, displayOrder, subjectCount }] }` |
| GET | `/api/v1/semesters/:semesterId/subjects` | `{ semester, subjects: [{ id, semesterId, name, displayOrder, sectionCount }] }` |
| GET | `/api/v1/subjects/:subjectId/sections` | `{ subject, sections: [{ id, subjectId, name, displayOrder, resourceCount }] }` |
| GET | `/api/v1/sections/:sectionId/resources` | `{ section, resources, pagination }` (newest first) |
| GET | `/api/v1/resources/:id` | `{ resource }` with `section`, `subject`, `semester` context |
| GET | `/api/v1/search?q=&semesterId=&subjectId=` | `{ resources, pagination }` |

Search: `q` is 2–100 characters; up to 5 whitespace-separated terms, all of which must match the title, description, section name or subject name (case-insensitive). `%` and `_` are matched literally.

**Signed-in users — PDF delivery** (`Authorization: Bearer <token>`):

| Method | Endpoint | Behavior |
|---|---|---|
| GET | `/api/v1/resources/:id/file` | Streams the PDF with `Content-Disposition: inline` |
| GET | `/api/v1/resources/:id/download` | Same, as `attachment`; records a download (repeats within 60 s are not double counted) |

Both send `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`. Because the bearer token cannot be attached to an `<iframe>`/`<a href>`, the frontend must fetch the file with the token (e.g. axios `responseType: 'blob'`) and open an object URL.

**Admin only** (`/api/v1/admin/*`; 401 without a token, 403 for non-admins):

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/admin/semesters` | Create. Body `{ name, displayOrder? }` (order defaults to last) |
| PATCH / DELETE | `/admin/semesters/:id` | Update / delete |
| POST | `/admin/semesters/:semesterId/subjects` | Create subject |
| PATCH / DELETE | `/admin/subjects/:id` | Update / delete |
| POST | `/admin/subjects/:subjectId/sections` | Create section |
| PATCH / DELETE | `/admin/sections/:id` | Update / delete |
| POST | `/admin/sections/:sectionId/resources` | Upload. `multipart/form-data`: `file` (PDF), `title`, `description?` |
| PATCH | `/admin/resources/:id` | Update `title`, `description`, `sectionId` |
| PUT | `/admin/resources/:id/file` | Replace the PDF (`multipart`, field `file`) |
| DELETE | `/admin/resources/:id` | Delete row and file |

Duplicate names within a parent → 409. Deleting a semester/subject/section that still has children → 409 (empty it first). Upload failures: 400 (not a PDF / bad fields), 413 (over `MAX_PDF_SIZE_MB`, default 25).

## 4. Student features (Phase 8) — implemented and integration-tested

All routes require login and only ever read or write the caller's own records.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/me/bookmarks` | Paginated bookmarks (newest first) |
| PUT | `/api/v1/me/bookmarks/:resourceId` | Add; idempotent (201 new, 200 existing; 404 unknown resource) |
| DELETE | `/api/v1/me/bookmarks/:resourceId` | Remove; idempotent (204) |
| GET | `/api/v1/me/downloads` | Paginated download history |
| GET | `/api/v1/me/views` | Paginated reading history |
| POST | `/api/v1/me/views` | Body `{ resourceId }`. Starts a view; a repeat within 30 min returns the existing view (200), so double effects cannot inflate counts |
| PATCH | `/api/v1/me/views/:id` | Body `{ durationSeconds }`. Never decreases, never exceeds server-measured elapsed time (+5 s), capped at 4 h |
| POST | `/api/v1/me/sessions` | Start (or return the open) session; sessions idle > 30 min are closed |
| POST | `/api/v1/me/sessions/:id/heartbeat` | Body `{ activeSeconds }`; same bounds as views |
| POST | `/api/v1/me/sessions/:id/end` | End; idempotent |
| GET / PATCH | `/api/v1/me/preferences` | `{ leaderboardOptOut }` |
| GET | `/api/v1/leaderboard?period=week\|month\|all&limit=` | Ranked by reading time. Entries: `{ rank, username, studySeconds, resourcesStudied, isCurrentUser }`; plus `currentUser: { optedOut, rank, studySeconds }` |

Leaderboard privacy: participation is on by default; opted-out and inactive users are excluded from entries and ranks. Other users see only the username (never the display name or user id).

## 5. Notifications and push subscriptions (Phase 9) — implemented and integration-tested

All `/me/*` routes require login and only touch the caller's own records.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/me/notifications?unread=true\|false&page=&limit=` | `{ notifications: [{ id, title, message, isRead, createdAt, resource: { id, title } \| null }], unreadCount, pagination }` |
| GET | `/api/v1/me/notifications/unread-count` | `{ unreadCount }` (for a badge) |
| PATCH | `/api/v1/me/notifications/:id/read` | Mark read (204, idempotent; 404 if not yours) |
| POST | `/api/v1/me/notifications/read-all` | `{ updated }` |
| DELETE | `/api/v1/me/notifications/:id` | Delete (204, idempotent) |
| GET | `/api/v1/me/push-subscriptions` | Registered devices (`id, provider, deviceName, createdAt`); the token is never returned |
| POST | `/api/v1/me/push-subscriptions` | Body `{ provider: "webpush"\|"fcm", token, deviceName? }`. Duplicate device → 200; max 10 devices → 409 |
| DELETE | `/api/v1/me/push-subscriptions/:id` | Remove a device (204) |
| POST | `/api/v1/admin/notifications` | Admin only. Body `{ title, message, resourceId? }`. Sends to every active user; returns `{ recipients }` |

**Push status:** subscriptions are only *stored*. No push message is sent yet; real browser push needs VAPID keys, a sender library and HTTPS, and is deferred to deployment/PWA phases. In-app notifications work fully.

## 6. Admin dashboard and user management (Phase 10) — implemented and integration-tested

All routes are admin only (`401` without a token, `403` for a normal user) and respond with `Cache-Control: no-store`. Statistics are computed from `downloads`, `resource_views` and `user_sessions`; day boundaries are UTC.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/admin/stats/overview` | `{ users: { total, active, inactive, admins, newLast7Days, activeLast7Days }, content: { semesters, subjects, sections, resources, storageBytes }, engagement: { downloads, downloadsLast7Days, views, viewsLast7Days, readingSeconds } }`. `activeLast7Days` counts distinct users with a session active in the last 7 days |
| GET | `/api/v1/admin/stats/top-resources?metric=downloads\|views\|reading&period=week\|month\|all&limit=` | Defaults `downloads`, `month`, 10 (max 50). `{ metric, period, resources: [{ id, title, section, subject, semester, value }] }`; `value` is a count, or seconds for `reading`. No storage path, uploader or filename |
| GET | `/api/v1/admin/stats/activity?days=` | `days` 1–90 (default 30), including today. `{ days, series: [{ date, downloads, views, readingSeconds, newUsers, activeUsers }] }`, one entry per day, zero-filled |
| GET | `/api/v1/admin/users?q=&role=user\|admin&status=active\|inactive&page=&limit=` | Paginated, newest first. `q` matches username or name (case-insensitive, wildcards literal). Items: `{ id, name, username, role, isActive, createdAt, updatedAt }`; credentials are never returned |
| PATCH | `/api/v1/admin/users/:id` | Body `{ isActive?: boolean, role?: "user"\|"admin" }` (at least one). Returns `{ user }`. `409` if an admin changes their own role/status; `404` unknown user. A request that changes nothing is a no-op (200, not audited) |

Rules for `PATCH /admin/users/:id`:
- Deactivating a user revokes all of their refresh tokens in the same transaction.
- The acting admin is re-checked inside the transaction, and user changes are serialised with an advisory lock, so the system cannot lose its last active admin, even if two admins demote each other at the same instant.
- Audit entries (`audit_logs`): `user.deactivate`, `user.activate`, `user.role_change` (metadata `{ username, from, to }`). A request that changes both fields writes two entries.

### Authentication behaviour (Phase 11)

- Every authenticated request now checks the account in the database. A deactivated or deleted account gets `401 { "error": "Account unavailable" }` immediately, even with an unexpired access token. The role used for authorization is the database role, so promotions and demotions apply on the next request. The frontend should treat this 401 like any other: try one refresh, and sign the user out if that fails.
- Every response has an `X-Request-Id` header (server generated, exposed to browsers via CORS). Unexpected errors return `{ "error", "requestId" }` and log the same id.
- Storage problems (disk full, missing or unwritable storage directory) return `503 { "error": "File storage is temporarily unavailable", "requestId" }` instead of a generic 500.
