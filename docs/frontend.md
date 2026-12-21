# NotesHub V2 — Frontend foundation (handoff for the designer)

## 1. Status

The developer has built everything that is not visual. Your job is the look and layout.

**Built and ready**
- API layer (`src/api/`): every backend endpoint the app needs, with sign-in handling and error normalization.
- Sign-in state and route guards (`src/auth/`): sign in, register, recover, sign out, session restore on page load.
- Route table (`src/App.jsx`) with all screens, public, signed-in, and admin.
- Working placeholder pages (`src/pages/`), each loading real data with loading, error, and empty states.
- Shared components (`src/components/`): `Loading`, `ErrorMessage`, `Empty`, `Pager`, `Layout`.

**Not built yet** (see section 7): reading-time tracking, notification badge, admin charts, PDF upload screens, push notifications, offline mode.

**Checks done:** build, lint (0 warnings), 9 API-layer unit tests, and an end-to-end run through the Vite proxy against the real backend (sign-in cookie, refresh rotation, protected routes, sign-out). The screens have **not yet been opened in a browser**. The first browser check is part of your work.

## 2. Run it

```bash
# terminal 1: the API
cd backend && npm run dev          # http://localhost:5000

# terminal 2: the app
npm install
npm run dev                        # http://localhost:5173, /api is forwarded to :5000
```

Other commands: `npm test` (API-layer tests), `npm run build`, `npm run lint`.
No environment variables are needed in development. Optional: `API_TARGET` (if the API is not on port 5000), and `VITE_API_BASE_URL` (only if the app and API are on different origins in production).

**Never give the designer `backend/.env`, database passwords, the JWT secret, or real account credentials.**

## 3. Who changes what

| Area | Where | Designer may change |
|---|---|---|
| Look, layout, markup, class names | `src/pages/*`, `src/components/*` | Yes |
| Global styles and theme | `src/index.css` | Yes |
| Data calls | `src/api/*` | No. Ask the developer first |
| Sign-in state, guards | `src/auth/*` | No. Ask the developer first |
| Data-loading hook | `src/hooks/useAsync.js` | No |
| Routes | `src/App.jsx` | Only with the developer |

Rules for every page:
1. Fetch data only through functions in `src/api/`, wrapped in `useAsync` (`src/hooks/useAsync.js`). Do not call `fetch` or `axios` directly from a page.
2. Show all three states: loading (`Loading`), error (`ErrorMessage` with `onRetry`), and empty (`Empty`).
3. Never hardcode academic data (semesters, subjects, resources). Everything comes from the API.
4. Never store tokens, user data, or PDFs in `localStorage`, `sessionStorage`, or IndexedDB.
5. Show PDFs only through `fetchResourcePdfUrl` (`src/api/files.js`). Never link to `/api/.../file` directly, because a plain link cannot send the sign-in token. Release the temporary URL when done.
6. Use the shared components for lists, pages, and errors, so the look stays consistent.

## 4. Routes and what each page calls

Access: **public** (anyone), **guest** (signed-out users only), **user** (any signed-in user), **admin** (admins only).

| Path | Page | Access | API functions used |
|---|---|---|---|
| `/` | HomePage | public | `listSemesters` |
| `/semesters/:semesterId` | SemesterPage | public | `listSubjects` |
| `/subjects/:subjectId` | SubjectPage | public | `listSections` |
| `/sections/:sectionId` | SectionPage | public | `listResources` |
| `/resources/:id` | ResourcePage | public (read and download need sign-in) | `getResource`, `downloadResourcePdf`, `saveBookmark`, `removeBookmark` |
| `/search?q=` | SearchPage | public | `search` |
| `/login`, `/register`, `/recover` | LoginPage, RegisterPage, RecoverPage | guest | `login` / `register` / `recoverAccount` (via `useAuth`) |
| `/resources/:id/read` | ReaderPage | user | `fetchResourcePdfUrl` |
| `/bookmarks` | BookmarksPage | user | `listBookmarks`, `removeBookmark` |
| `/history` | HistoryPage | user | `listViews`, `listDownloads` |
| `/notifications` | NotificationsPage | user | `listNotifications`, `markNotificationRead`, `markAllNotificationsRead`, `deleteNotification` |
| `/leaderboard` | LeaderboardPage | user | `getLeaderboard` |
| `/settings` | SettingsPage | user | `getPreferences`, `setLeaderboardOptOut` |
| `/admin` | AdminOverviewPage | admin | `getOverview`, `getTopResources` |
| `/admin/users` | AdminUsersPage | admin | `listUsers`, `updateUser` |
| `/admin/content` | AdminContentPage | admin | `listSemesters`, `createSemester` (starter only) |
| `/admin/notifications` | AdminNotifyPage | admin | `sendBroadcast` |
| anything else | NotFoundPage | public | none |

The full set of functions, with the data shape each returns, is in the `src/api/` files. Comments mark each return value. The API reference is `docs/api.md`.

## 5. How sign-in works (for anyone touching login UI)

- The access token lives only in memory, so it is gone after a reload. The refresh token is an HttpOnly cookie that JavaScript cannot read.
- On page load the app makes one refresh request. If the cookie is valid, the user stays signed in.
- Access tokens last 15 minutes. On a `401`, the app refreshes once and retries once, silently.
- If the refresh fails (signed out elsewhere, expired, or the account was deactivated), the user is signed out and sent to `/login`.
- Role changes apply on the next request. The browser's `isAdmin` flag comes from the last refresh. The API checks every request, so the browser flag only controls what is shown.
- Public calls never trigger a refresh, so a wrong password is reported as a normal error.

## 6. Errors

Every failed API call throws an `ApiError` with:
- `message`: the server's message, safe to show to the user,
- `status`: the HTTP status (`0` means the server could not be reached),
- `requestId`: shown as "Reference" in `ErrorMessage`, so a user can report it.

## 7. Not connected yet (developer's next steps)

- **Reading-time tracking.** On the reader page: call `startView(resourceId)` on open, `updateView(viewId, seconds)` about every 30 seconds and on leaving. Call `startSession()`, `sendHeartbeat(sessionId, activeSeconds)`, and `endSession(sessionId)` for active time. The server reuses an open view within 30 minutes, so repeated starts (including React StrictMode's double run) are harmless.
- **Notification badge.** `getUnreadCount()` on a timer or after actions.
- **Admin charts.** `getActivity(days)` returns a zero-filled daily series, ready for Recharts.
- **Admin editing screens.** Subject, section, and resource editing and PDF upload. The API functions already exist (`updateSubject`, `deleteSubject`, `updateSection`, `deleteSection`, `uploadResource`, `updateResource`, `replaceResourceFile`, `deleteResource`).
- **Push notifications.** The subscription API exists (`addPushSubscription`), but the server does not send pushes yet.
- **Offline mode (PWA).** Not started. Never cache PDFs, sign-in responses, or private data.

## 8. Deployment and limits to know

- **The app and the API must share a site.** The refresh cookie is `SameSite=Lax`. If the frontend and API are on unrelated domains, sessions will not be restored and sign-in will appear to fail. Decide the hosting setup in Phase 14, ideally one origin or subdomains of one domain.
- **Rate limits (per IP, per 15 minutes):** sign-in allows 10 failed attempts (successful sign-ins never count); register and recovery 10 requests; refresh 600; all `/api` routes 1000.
