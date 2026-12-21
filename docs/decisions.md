# NotesHub V2 — Architecture Decision Records

This document records important architectural decisions and their rationale.

**Status labels**
- Accepted: chosen direction for the project.
- Planned: intended direction that still requires implementation or final verification.

## ADR-001: Rebuild NotesHub as V2

**Status:** Accepted

**Decision:** Develop NotesHub V2 as a separate version rather than modifying NotesHub V1.

**Rationale:**
- Establish a maintainable architecture.
- Improve security and authentication.
- Correct technical limitations.
- Support future features without carrying forward unnecessary legacy constraints.

**Consequence:** V1 must remain untouched during V2 development.

## ADR-002: Use PostgreSQL

**Status:** Accepted

**Decision:** Use PostgreSQL as the relational database.

**Rationale:**
- Support relationships between users, academic resources, and user activity.
- Enforce data integrity with constraints and foreign keys.
- Support transactions and indexed queries.

**Current state:** The `noteshub_v2` database and initial 14-table schema have been created.

## ADR-003: Use Node.js and Express

**Status:** Accepted

**Decision:** Build the backend with Node.js and Express.

**Rationale:**
- Provide HTTP API endpoints.
- Integrate with PostgreSQL.
- Keep backend logic separate from frontend presentation.

**Current state:** The server, database connection pool, health endpoint, and basic middleware are present.

## ADR-004: Use React and Vite for the Frontend

**Status:** Accepted

**Decision:** Use React with Vite for the web frontend.

**Rationale:**
- Build reusable interface components.
- Support client-side navigation.
- Enable a responsive website experience.

**Current state:** The frontend project skeleton exists. Complete application screens and API integration remain future work.

## ADR-005: Use a Dynamic Academic Hierarchy

**Status:** Accepted

**Decision:** Organize academic resources using the hierarchy:

`Semester → Subject → Section → Resource`

**Rationale:**
- Avoid hardcoding semester and subject lists.
- Allow administrators to manage academic organization through data.
- Support adding or updating academic content without redesigning the application.

## ADR-006: Separate User and Administrator Permissions

**Status:** Accepted

**Decision:** Use `user` and `admin` roles, with authorization enforced by the backend.

**Rationale:**
- Restrict resource management to administrators.
- Prevent users from gaining privileges through frontend changes.
- Centralize access-control rules.

**Consequence:** Every protected backend operation must verify the caller's permissions.

## ADR-007: Use Token-Based Authentication

**Status:** Planned

**Decision:** Use short-lived JWT access tokens and refresh tokens with rotation and revocation.

**Intended requirements:**
- Store password hashes, not plaintext passwords.
- Store refresh tokens securely.
- Use an HttpOnly cookie for the refresh token.
- Revoke sessions during logout and other appropriate security events.

**Rationale:** Provide authenticated sessions with explicit expiry and revocation controls.

**Open work:** Finalize token lifetimes, cookie configuration, CSRF protections, and recovery flows before implementation.

## ADR-008: Keep PDF Files Outside the Public Frontend

**Status:** Planned

**Decision:** Store academic PDFs in backend-controlled storage and serve them through authorized application routes.

**Rationale:**
- Avoid exposing private storage directories.
- Enforce access checks before file delivery.
- Keep file operations separate from public frontend assets.

**Open work:** Implement upload validation, safe filenames, storage controls, and authorized downloads.

## ADR-009: Use Versioned API Routes

**Status:** Accepted

**Decision:** Place API endpoints under `/api/v1`.

**Rationale:**
- Keep API organization consistent.
- Make future API evolution easier.
- Separate API routes from the root server endpoint.

## ADR-010: Keep Secrets Out of Source Control

**Status:** Accepted

**Decision:** Store local secrets in environment variables and exclude `.env` from Git.

**Rationale:**
- Reduce accidental credential exposure.
- Separate environment-specific configuration from application code.

**Consequence:** `.env.example` must contain placeholders only.

## ADR-011: Build Website First, PWA Later

**Status:** Accepted

**Decision:** Prioritize a responsive website before adding Progressive Web App capabilities.

**Rationale:**
- Establish the core user experience first.
- Avoid adding offline and installation complexity before the main application is stable.

**Consequence:** PWA functionality is a later phase, not a prerequisite for the initial website.

## ADR-012: Target Zero-Cost Deployment

**Status:** Accepted as a project constraint

**Decision:** Prefer deployment and infrastructure options that can operate within a ₹0 budget.

**Rationale:** Keep the project accessible without requiring paid infrastructure.

**Consequence:** Hosting, storage, database, bandwidth, and service limits must be evaluated before choosing production services. Free-tier availability and restrictions may change.

## ADR-013: No AI Features in the Initial Product

**Status:** Accepted

**Decision:** Do not add AI features to NotesHub V2.

**Rationale:** Keep the project focused on academic resource discovery, access, administration, and reliability.

## ADR-014: Document Implementation Progress

**Status:** Accepted

**Decision:** Maintain architecture, database, API, security, development, and content documentation.

**Rationale:**
- Make decisions traceable.
- Record actual implementation progress.
- Distinguish working features from planned features.

**Consequence:** Documentation must be updated when implementation or architectural decisions change.

## Future Decisions

Create a new decision record when a significant choice is made about:
- Authentication and session lifecycle
- PDF storage provider
- Deployment platform
- Search implementation
- Pagination and API response formats
- Backup and data retention policies

Do not mark a planned decision as implemented until the corresponding functionality has been verified.

## Phase 6–8 decisions

- **Public metadata, private files.** Browsing and search need no login; PDF delivery requires one. Public responses exclude storage paths, uploader and original filename.
- **Hierarchy deletes are refused while children exist** (409) rather than cascading, so stored PDFs are never orphaned by a database cascade.
- **`multer` added** (only new dependency): Node has no built-in multipart parser; disk storage + size limits avoids buffering uploads in memory. Configured with `defParamCharset: 'utf8'`.
- **`app.js` split from `server.js`** so the app can be tested without binding the configured port. No behavior change.
- **`npm test` now runs `test/*.test.js` only**; DB-backed tests are in `test-integration/` (`npm run test:integration`) and refuse to run unless `DB_NAME` ends in `_test`.
- **Leaderboard metric:** total reading time from `resource_views.duration_seconds`; default participation with opt-out column; username (not full name) is shown.
- **PDF access from the browser** uses authenticated blob fetches instead of signed URLs, to keep the existing bearer-token model.

## Phase 10–11 decisions

- **Per-request database check in `authenticate`** (instead of a token-version column or a cache). One primary-key lookup is cheap at this scale, needs no migration, and makes deactivation and role changes immediate. A short-lived cache can be added later if it ever shows up in profiling.
- **Role is read from the database**, not trusted from the JWT claim. The claim is still issued but no longer authoritative.
- **Statistics are derived from existing tables.** `analytics_events` is not written or read; it would duplicate `downloads`, `resource_views` and `user_sessions`. Revisit only if a metric appears that those tables cannot answer.
- **UTC day boundaries** for the activity series; the frontend can relabel if local days are wanted.
- **No audit-log reading endpoint yet.** Entries are written; viewing them in the dashboard can be added when the admin UI needs it.
- **No new migration.** Phases 10–11 use the existing schema.

## Phase 12 foundation decisions

- **Access token kept in memory, not `localStorage`.** Costs one refresh request on each page load, in exchange for not leaving a readable token behind for any script to take.
- **Vite proxies `/api` in development.** The app and API share one origin, so the refresh cookie and sign-in work without CORS or cookie configuration. Production hosting must keep the same property (see `docs/frontend.md`, section 8).
- **One shared refresh request.** Concurrent refreshes wait for the same promise, because rotated refresh tokens cannot be used twice.
- **Refresh has a separate, higher rate limit (600 per 15 minutes per IP).** Login stays at 10. Refresh is protected by a 256-bit token, not by guessing, so sharing the login limit only caused false lockouts.
- **Designer owns the look; the developer owns data and auth.** Pages call only `src/api` through `useAsync`, so a visual redesign cannot change data behaviour, and the API layer can change without touching the screens.
- **Placeholder pages are functional.** Each one loads real data with loading, error and empty states, so the designer restyles working screens rather than starting from nothing.
- **Tailwind wired up.** It was installed but not connected to the build; now it is, with the theme left to the designer.
- **No browser test in this phase.** The API layer has unit tests, and the backend was checked through the proxy with real requests. The first visual check belongs to the designer and should be recorded in the development log.

## Rate-limit decision (Phase 12)

- **Sign-in counts only failed attempts** (10 per 15 minutes per IP). Counting successes too would lock out a whole campus behind one IP. Register and recovery keep the full count, since they can be abused whether or not they succeed.
