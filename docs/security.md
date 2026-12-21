# NotesHub V2 — Security Documentation

## 1. Purpose

This document records the implemented security controls and outstanding requirements for NotesHub V2. Implementation and testing status must be distinguished from planned requirements.

## 2. Authentication and Passwords

Implemented:
- Password hashing and verification using Argon2.
- JWT access-token creation and verification.
- Access-token issuer, audience, algorithm, and claim validation.
- Refresh tokens generated using cryptographically secure randomness.
- Refresh tokens stored in the database as SHA-256 hashes.
- Refresh-token rotation and revocation.
- HttpOnly refresh-token cookie scoped to `/api/v1/auth`.
- Password recovery using a hashed recovery code.
- Successful password recovery revokes active refresh-token sessions.

The current automated tests cover password hashing and verification. Authentication service flows have also been manually tested.

Outstanding:
- Broader automated integration tests for registration, login, refresh, logout, and recovery.
- Review recovery-code lifecycle, expiry, and rotation requirements.
- Verify production error redaction and HTTPS deployment settings.

## 3. Authorization

Implemented:
- Bearer-token authentication middleware.
- Role-based authorization middleware for `user` and `admin`.
- An administrator access-check endpoint.
- HTTP 401 for missing or invalid authentication.
- HTTP 403 when the authenticated role lacks permission.

Automated middleware tests cover missing and invalid tokens, missing identity, role rejection, and permitted admin access.

Resource ownership and per-resource authorization must be implemented and tested when resource APIs are added.

## 4. Rate Limiting and API Protections

Configured:
- Rate limiting on registration, login, refresh, and recovery endpoints.
- Helmet security headers.
- CORS configured using `FRONTEND_URL`.
- JSON request body limit of 1 MB.
- Central error handling.
- Parameterized SQL should be used for database operations.

Rate limiting has been manually verified. Its exact threshold and behavior should receive isolated automated tests.

## 5. Database and Secrets

Implemented or established:
- Dedicated PostgreSQL application role: `noteshub_app`.
- Database credentials and application secrets are configured through environment variables.
- `.env` is excluded from version control.
- `.env.example` uses placeholder values.

Outstanding:
- Review database grants for least privilege.
- Review dependency security advisories.
- Verify secrets are absent from tracked files and frontend bundles.
- Establish and test backup and restore procedures.

Never commit credentials or expose passwords, recovery codes, tokens, cookies, or password hashes in logs.

## 6. PDF and File Security

The complete private PDF upload and secure-serving workflow is not yet implemented.

Required before release:
- Store files outside the public frontend directory.
- Validate file type and content.
- Enforce upload size limits.
- Use server-controlled storage names.
- Prevent path traversal.
- Restrict upload and deletion to authorized administrators.
- Verify authorization before serving files.
- Avoid exposing filesystem paths.
- Use safe response headers.

## 7. Sessions and Refresh-Token Replay

Manual checks verified refresh-token rotation, rejection of a previously rotated token, and revocation of other active refresh sessions after token replay.

Automated integration coverage for these scenarios remains outstanding.

## 8. Security Test Checklist

- [x] Password hashing and verification unit tests.
- [x] Authentication middleware rejects missing and invalid tokens.
- [x] Authorization middleware rejects missing identity and unauthorized roles.
- [x] Authorization middleware permits the required role.
- [x] Manual checks of core authentication and recovery flows.
- [x] Manual checks of refresh-token rotation and replay handling.
- [x] Manual check of authentication endpoint rate limiting.
- [ ] Automated end-to-end authentication and session tests.
- [ ] Automated tests for refresh-token replay and session revocation.
- [ ] Cross-account access and resource ownership tests.
- [ ] SQL injection testing of implemented resource APIs.
- [ ] PDF upload, path traversal, and unauthorized download tests.
- [ ] Verify CORS behavior against allowed and disallowed origins.
- [ ] Verify production error responses and deployment security.
- [ ] Review database permissions and test backup restoration.

## 9. Current Status

The authentication and basic authorization implementation is present and its principal flows have been manually verified. Automated tests cover middleware behavior and password handling, but do not yet provide comprehensive integration coverage.

Academic resource APIs, per-resource ownership checks, private PDF handling, application-level audit logging, and production hardening remain outstanding. Do not consider the application production-ready until the relevant controls are implemented and tested.

## Phase 6–8 controls (implemented; covered by `npm run test:integration`)

- **Private PDF storage:** files live in `STORAGE_DIR` (default `backend/storage/pdfs`), outside any publicly served directory, under server-generated `<uuid>.pdf` names. The database stores only that key; clients never see paths.
- **Upload validation:** admin-only; authentication/authorization run before the upload is parsed. Size limit (`MAX_PDF_SIZE_MB`), one file, `.pdf` + `application/pdf` as a first filter, then content check (`%PDF-` header at byte 0 and `%%EOF` near the end). Client filenames are stripped of path components and control characters. Temp files are removed on every failure path.
- **Path traversal:** storage keys are matched against a strict UUID pattern before any filesystem access; a tampered `storage_path` returns 404 (tested).
- **Delivery:** login required; `Cache-Control: private, no-store`, `nosniff`, RFC 5987 filenames.
- **Consistency:** DB row is removed before its file; a replaced file is removed only after the row points at the new one; a failed insert removes the new file. A crash at the wrong moment can leave an orphan file, never a row without a file.
- **Ownership:** every `/me/*` query is scoped by the token's user id; cross-user access returns 404 (tested).
- **Anti-inflation:** view/session durations are bounded by server-measured elapsed time; duplicate starts are serialised with advisory locks and reuse the open record; downloads within 60 s are not double counted.
- **SQL:** parameterised everywhere; table names in dynamic SQL are internal constants. `LIKE` wildcards in search input are escaped.
- **Audit:** admin create/update/delete actions write to `audit_logs` (no credentials, tokens or paths in metadata).

Known limitations:
- PDF content check is structural, not a malware scan; PDFs are only ever served as downloads/blob fetches, not embedded into the app's origin.
- Local-disk storage will not persist on most free hosts; see the deployment phase.
- Deployed behind a proxy, set `TRUST_PROXY` so rate limiting sees real client IPs.

## Phase 10–11 controls (implemented; covered by unit and integration tests)

- **Immediate deactivation.** `authenticate` verifies the JWT and then looks the user up by primary key on every request. A deactivated or missing account is rejected with 401 at once (previously up to 15 minutes of residual access). Deactivation also revokes the user's refresh tokens, so they cannot start a new session.
- **Role from the database.** Authorization uses the stored role, not the role claim inside the token, so a demoted admin loses access on the next request. A database failure during authentication is reported as a 500, never as a misleading 401.
- **No self-lockout, no last-admin loss.** Admins cannot change their own role or status. Role/status changes run in one transaction under an advisory lock and re-verify that the acting admin is still an active admin (tested with concurrent mutual demotion).
- **Audit coverage.** Every user role/status change is written to `audit_logs` with the acting admin, target user, and old/new value. Metadata holds no credentials or tokens.
- **Log hygiene.** Error logs contain only the error class, code and a message with absolute paths redacted, plus the request id. Request bodies, headers, cookies, tokens and recovery data are never logged. Error responses never include paths.
- **Request ids** are generated server-side (client-supplied values are ignored) so they cannot be used to forge log entries.
- **Storage failures** map to 503 with a request id; the existing file-delivery code already answers 404 for a missing file.
- **Graceful shutdown** closes idle connections and force-exits after 10 s.

Known limitations (still open):
- Access tokens remain valid cryptographically for up to 15 minutes, but are useless for deactivated accounts because of the per-request lookup. Cost: one indexed query per authenticated request.
- No HTTP access log and no process-level `unhandledRejection` handler yet.
- Orphan PDF files (after a crash between row and file deletion) are not swept automatically.

## Phase 12 foundation: frontend controls (implemented; API layer unit-tested, end-to-end checked through the Vite proxy)

- **Access token in memory only.** Never written to `localStorage`, `sessionStorage` or IndexedDB, so a script cannot read it after a page reload. The refresh token is an HttpOnly cookie that JavaScript cannot read.
- **Refresh tokens rotate safely.** Concurrent refreshes share one request. Without this, React StrictMode's double effect would replay the rotated cookie, which the server treats as theft and answers by revoking every session. Covered by a unit test that fails when the protection is removed.
- **Public calls never refresh.** A wrong password is reported directly, not treated as an expired session.
- **PDFs need the token.** They are fetched as blobs with the bearer token, shown from a temporary local URL, and released afterwards. Nothing links to a protected file directly.
- **Route guards are for display only.** Every request is still checked by the API, so hiding a screen is never the only protection.
- **Sign-in limit counts only failed attempts.** A successful sign-in never uses up the budget, so a campus behind one IP is not locked out by its own users. Password guessing is still limited to 10 failed attempts per 15 minutes per IP. Register and recovery keep the full count. Proven by an integration test.
- **Refresh has its own rate limit.** It used to share the 10-per-15-minutes limit with login, which would have locked a campus network out after a few page loads. An integration test proves refresh is not throttled and login still is.

Known limits (open):
- Access tokens stay valid cryptographically for up to 15 minutes; deactivation is still immediate because the API checks the database on every request.
- The refresh cookie is `SameSite=Lax`, so frontend and API must share a site in production (see `docs/frontend.md`).
- No browser-level checks yet (content security policy, storage of uploaded PDFs in the browser). Add a CSP when the hosting is chosen.
