# NotesHub V2 — Project Context & Status (updated 2026-12-20)

Use this file to brief any assistant. It supersedes the earlier handover where they differ.

## 1. Role and rules
Act as senior full-stack engineer / reviewer on an **existing** project (not greenfield). Owner: BSc CS student, Arch Linux, VS Code, wants concise explanations, minimal repeated verification, steady progress.
Priorities: finish functionality → preserve working code → essential security → maintainable/testable → no scope creep → accurate docs.
Hard constraints: ₹0 budget (free/open-source only); V1 untouched; no AI features; no hardcoded semesters/subjects/resources; no unnecessary dependencies; never expose secrets/tokens/hashes/paths; private PDFs never in a public directory; additive reversible migrations only; do not claim "done" without working code and proportionate tests; inspect real files before replacing anything.

## 2. Stack and layout
Backend (`backend/`): Node (ESM), Express 5, PostgreSQL via `pg` (no ORM), `argon2`, `jose` (HS256 access JWT), `helmet`, `cors`, `express-rate-limit`, `multer` (only addition: PDF uploads), `nodemon`. Tests: Node built-in runner.
Frontend (repo root): React 19, Vite, Tailwind v4, Axios, React Router 7, Lucide, Motion, Recharts. **Still the untouched Vite starter.**
DB: `noteshub_v2`, role `noteshub_app`, 127.0.0.1:5432. Start: `sudo systemctl start postgresql`.
Backend structure: `src/app.js` (app, middleware, central error handler) · `src/server.js` (listen/shutdown) · `config/env.js` · `database/pool.js` · `routes/` · `controllers/` · `services/` (SQL lives here) · `middleware/` · `utils/` (token, password, storage, pdf, validate, http-error) · `test/` (unit) · `test-integration/` (DB-backed).
Env vars: PORT, NODE_ENV, DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, FRONTEND_URL, JWT_ACCESS_SECRET (≥32 bytes); optional STORAGE_DIR (default `storage/pdfs`), MAX_PDF_SIZE_MB (25), TRUST_PROXY.
Docs: `docs/{architecture,database,api,security,decisions,development-log,content-log}.md`; SQL in `docs/database/` (`schema.sql`, `phase1-fixes.sql`, `phase6-8-migration.sql`, `phase9-migration.sql`).

## 3. Phase status
| Phase | Status |
|---|---|
| 1 Docs/setup, 2 Database, 3 Backend foundation | Done |
| 4 Authentication, 5 Authorization | Done; manually verified + unit tests (full auth-service integration tests still missing) |
| 6 Academic hierarchy + resource APIs | **Done**, integration-tested |
| 7 Private PDF storage/delivery | **Done**, integration-tested |
| 8 Student features | **Done**, integration-tested |
| 9 Notifications | **Done** (in-app); push = storage only, nothing is sent |
| 10 Admin dashboard + analytics | **Done**, integration-tested (stats, user list, role/status change) |
| 11 Audit + operational reliability | **Done**, tested: per-request `is_active`/role check, request ids, log hygiene, 503 on storage failure, user-management audit. Not done: access log, `unhandledRejection` handler |
| 12 Frontend | **Foundation done** (API layer, sign-in, routes, guards, placeholder pages; 9 unit tests; checked via proxy). **Screens and visual design: for the designer** — see `docs/frontend.md`. Not browser-tested yet. Remaining: reading/session tracking, notification badge, admin charts and editing screens |
| 13 Testing/QA | Not started (backend tests exist: 19 unit + 31 integration) |
| 14 Deployment | Not started |
| 15 PWA/mobile | Not started |
| 16 Launch + docs | Not started |

## 4. What exists (API summary; full detail in `docs/api.md`)
Auth: register, login, refresh (rotating, replay-detecting, HttpOnly cookie `noteshub_refresh` at `/api/v1/auth`), logout, recover (recovery code), `GET /auth/me`; rate limited. Roles `user`/`admin`.
Public: `GET /semesters`, `/semesters/:id/subjects`, `/subjects/:id/sections`, `/sections/:id/resources`, `/resources/:id`, `/search?q=` (paginated; page/limit validated, max 50).
Signed-in: `GET /resources/:id/file` (inline) and `/download` (attachment, recorded); `/me/bookmarks`, `/me/downloads`, `/me/views` (start/duration), `/me/sessions` (start/heartbeat/end), `/me/preferences` (leaderboard opt-out), `GET /leaderboard`, `/me/notifications*`, `/me/push-subscriptions`.
Admin (`/admin/*`, admin only): CRUD for semesters/subjects/sections; resource upload (`multipart`), metadata PATCH, file replace, delete; `POST /admin/notifications` broadcast; `GET /admin/access-check`; `GET /admin/stats/overview|top-resources|activity`; `GET /admin/users` (q/role/status, paginated); `PATCH /admin/users/:id` (`isActive`/`role`; audited; no self-change). Every response has `X-Request-Id`; a deactivated account gets `401 Account unavailable` immediately.

## 5. Key decisions
- Browsing/search public; PDFs require login; public responses never include storage path, uploader or original filename.
- Storage key `<uuid>.pdf` (relative) in DB; strict UUID-pattern check before any filesystem access; content validated (`%PDF-` header + `%%EOF`), not just extension/MIME.
- Deleting a hierarchy node with children → 409 (no cascades), so files are never orphaned. Resource delete removes row then file.
- Reading time is bounded by server-measured elapsed time; duplicate view/session starts reuse the open record (advisory locks); downloads within 60 s not double counted.
- Leaderboard: ranked by reading time, default participation with opt-out (`users.leaderboard_opt_out`), shows username only.
- Frontend must fetch PDFs with the bearer token as blobs (iframes/links cannot send it).
- `npm test` = unit only (`test/*.test.js`); `npm run test:integration` needs a `*_test` DB (refuses otherwise; deletes all rows).

## 6. Run / test
```
cd backend && npm install && npm run dev        # API on :5000
npm test                                        # 19 unit tests
# integration (needs noteshub_v2_test with schema.sql, phase1-fixes.sql, both migrations, DML grants to noteshub_app)
DB_NAME=noteshub_v2_test npm run test:integration   # 31 tests
```
Apply migrations once on the real DB: `sudo -u postgres psql -d noteshub_v2 -f docs/database/phase6-8-migration.sql` then `phase9-migration.sql`.

## 7. Known issues / risks
- Phases 6–11 were verified on a sandbox PostgreSQL 16 built from the project SQL, **not yet on the owner's real database** or in a browser.
- `TABLES.txt` (repo root) is an older snapshot showing `resources.uploaded_at`; docs say it became `updated_at` — confirm with `\d resources`.
- `backend/.env` was inside the uploaded ZIP — rotate DB password/JWT secret if the ZIP was shared. Repo has a stray duplicate folder `noteshub-auth-phase4-5/` and a typo file `.gitignor` (safe to delete).
- Push notifications are not sent (needs VAPID/FCM keys + HTTPS).
- Local-disk PDF storage will not persist on most free hosts; needs an adapter or a host with a persistent volume at deployment.
- No seed data yet; the DB is empty until an admin creates a hierarchy. Create the first admin by inserting/promoting a user in SQL (no admin-creation endpoint exists by design).
- Design direction (not yet built): light Frutiger-Aero style, nature + tech, blue branding, matching dark theme; distinctive, not a generic dashboard.

## 8. Remaining work (in order)
1. **Phase 12 – Designer work:** API client with in-memory access token + cookie refresh (single-flight refresh on 401; if refresh fails, sign out — this also covers a deactivated account); auth pages; semester→subject→section→resource navigation from the API; search; PDF viewer via blob fetch; bookmarks/history; view/session tracking without duplicate effects (StrictMode-safe); notifications bell; leaderboard + opt-out; admin screens (hierarchy CRUD, upload, broadcast, stats); loading/empty/error states; the visual design above. No hardcoded academic data.
2. **Phase 13 – QA:** auth-service integration tests, full-workflow tests, security pass, fix real failures.
3. **Phase 14 – Deployment (free tier):** choose host for API + Postgres + persistent file storage; HTTPS, CORS/`FRONTEND_URL`, `TRUST_PROXY`, `NODE_ENV=production` (secure cookie), migrations, backups.
4. **Phase 15 – PWA:** manifest, installability, sensible offline shell; never cache PDFs, auth responses or private data; optionally real web push.
5. **Phase 16 – Launch:** setup/deployment docs, limitations, launch checklist, final docs/content log.

## 9. Working style for the next assistant
Inspect the repo once, implement in coherent batches, run focused tests, fix failures, update docs at milestones (keep "implemented/tested/planned" distinct), summarise changed files + commands + results briefly. Ask only when a missing decision would change architecture or product. Do not rebuild existing code or re-audit verified work.
