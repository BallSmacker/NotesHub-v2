# NotesHub V2 — Frontend Redesign Status

## Architecture & Constraints Preserved

- **API layer preserved**: `src/api/academic.js`, `src/api/admin.js`, `src/api/auth.js`, `src/api/http.js`, and `src/api/student.js` remain unchanged. `src/api/files.js` received a single backwards-compatible optional parameter (`{ onDownloadProgress }`) on `downloadResourcePdf` to report real Axios download progress.
- **Auth & routing preserved**: `src/auth/*`, `src/hooks/useAsync.js`, and the complete route table + guards in `src/App.jsx` remain untouched.
- **Security**: Access tokens remain in memory only; PDFs load strictly through `fetchResourcePdfUrl` with `URL.revokeObjectURL` cleanup; scroll positions use an in-memory `Map` (never `sessionStorage` or `localStorage`); only the non-sensitive theme preference (`noteshub_theme`) is stored in `localStorage`.
- **Dual-theme Frutiger Aero design system**:
  - Light theme: airy sky-blue & white frosted glass, cerulean/aqua accents, subtle botanical green highlights, soft pastel tinted cards.
  - Dark theme: deep abyssal teal-navy surfaces, luminous mint-emerald & aqua accents, restrained glass reflections, optical text compensation.
  - Typography: `Fraunces` (editorial serif display with italic accent emphasis), `Plus Jakarta Sans` (clean UI & body prose), `JetBrains Mono` (tabular numerals & IDs).
  - Flash-free initialization via synchronous inline script in `index.html` and Tailwind v4 `@custom-variant dark`.
  - Respects `prefers-reduced-motion` globally via `<MotionConfig reducedMotion="user">` and CSS media rules.

## 35 Micro-Interactions Checklist

| # | Micro-interaction | Status | Location / Notes |
|---|---|---|---|
| 1 | Toggle squash-to-confirm | Implemented | `ThemeToggle` in `src/components/AeroControls.jsx` (header) |
| 2 | Hold-to-confirm | Implemented | `HoldConfirmButton` on destructive actions in `AdminUsersPage`, `AdminContentPage`, and broadcast send in `AdminNotifyPage` |
| 3 | Magnetic button | Implemented | `MagneticButton` on Hero CTA in `HomePage`; disabled on touch and reduced motion |
| 4 | Expanding search | Implemented | `ExpandingSearch` in `Layout` header; Escape to close, submits to `/search?q=` |
| 5 | Sliding pill indicator | Implemented | `SlidingTabs` (`layoutId`) in `HomePage`, `SectionPage`, `HistoryPage`, `NotificationsPage`, `LeaderboardPage`, `SettingsPage`, `AdminOverviewPage`, `AdminUsersPage` |
| 6 | Velocity tilt | Implemented | `TiltCard` on hero preview and semester/subject/section cards; fine-pointer desktop only |
| 7 | Skeleton handoff | Implemented | `Loading` variants (`grid`, `list`, `detail`, `inline`) in `StatusMessage.jsx` |
| 8 | Origin-aware menu | Implemented | `OriginMenu` for signed-in account menu in `Layout.jsx` |
| 9 | Scroll-linked transition | Implemented | `ScrollReveal` on sections below the hero in `HomePage.jsx` |
| 10 | Liquid heart/bookmark | Implemented | `LiquidBookmarkButton` in `ResourcePage.jsx` and `ResourceCard.jsx` |
| 11 | Soft ripple click | Implemented | `RippleButton` across primary/secondary/danger buttons |
| 12 | Icon morphing | Implemented | `IconMorph` for Theme Sun/Moon, Mobile Menu/Close, Accordion Plus/Minus, Password Show/Hide |
| 13 | Smart tooltips | Implemented | `SmartTooltip` on icon-only actions in `ResourceCard`, `ReaderPage`, and `AdminContentPage` |
| 14 | Copy success morph | Implemented | `CopyButton` in `ResourceCard`, `ResourcePage`, and `ReaderPage` (never shows success on failure) |
| 15 | Sliding navigation underline | Implemented | Header nav in `Layout.jsx` (nested route aware) and `AdminSubnav.jsx` |
| 16 | Toast entrance | Implemented | `ToastProvider.jsx` (`AnimatePresence`, hover pause, accessible live region) |
| 17 | Focus glow | Implemented | Global `:focus-visible` and `.aero-input:focus` ring tokens in `src/index.css` |
| 18 | Accordion unfold | Implemented | `Accordion` in `AdminContentPage.jsx` and push devices panel in `SettingsPage.jsx` |
| 19 | Download progress morph | Implemented | `DownloadButton` using genuine `onDownloadProgress` when `Content-Length` is provided, truthful indeterminate indicator otherwise |
| 20 | Reorder glide | Implemented | Semester reordering in `AdminContentPage.jsx` with Motion `layout` and `PATCH /admin/semesters/:id` (`displayOrder`) persistence + rollback on failure. Subject/section reordering APIs also exist on backend if needed later. |
| 21 | Count-up numbers | Implemented | `CountUpNumber` for live API counts on `HomePage` and `AdminOverviewPage` |
| 22 | Soft shimmer | Implemented | `.aero-shimmer` on skeleton placeholders; disabled for reduced motion |
| 23 | Breadcrumb transition | Implemented | `Breadcrumbs` across `SemesterPage`, `SubjectPage`, `SectionPage`, `ResourcePage` |
| 24 | Draw-on checkbox | Implemented | `AeroCheckbox` (backed by native `<input type="checkbox">`) on `SettingsPage` |
| 25 | Living empty states | Implemented | `Empty` in `StatusMessage.jsx` with gentle floating open-book SVG and next-step actions |
| 26 | Press depth | Implemented | Active scale press feedback on `.aero-btn-primary`, `.aero-btn-secondary`, and `.aero-card-interactive` |
| 27 | Content crossfade | Implemented | Route crossfade in `Layout.jsx` and tab crossfade in `HistoryPage.jsx` |
| 28 | Status dot | Implemented | `StatusDot` for genuine unread notifications, active/inactive user status, and broadcast preview |
| 29 | Inline validation | Implemented | Field-level validation matching backend rules in `LoginPage`, `RegisterPage`, `RecoverPage`, and `AdminNotifyPage` |
| 30 | Back-to-top reveal | Implemented | `BackToTop` in `Layout.jsx` revealed after 360px scroll |
| 31 | Smart hover previews | Implemented | Description preview popover on desktop list `ResourceCard` using already-loaded metadata (zero extra fetches) |
| 32 | Cursor spotlight | Implemented | RAF-throttled CSS variable spotlight in `AmbientBackground.jsx` (fine pointer desktop only) |
| 33 | Animated theme ambience | Implemented | Theme-specific light sky/aqua and dark abyssal-teal/mint gradients and subtle floating orbs in `AmbientBackground.jsx` |
| 34 | Remembered scroll position | Implemented | In-memory `ScrollMemory.jsx` restoring scroll on `POP` back navigation for academic listings |
| 35 | Optimistic feedback | Implemented | Optimistic bookmark toggle/remove with rollback on API failure in `ResourcePage` and `BookmarksPage`, and optimistic semester reorder rollback in `AdminContentPage` |

## Known Backend & Environment Notes

- **Database connection**: In the current AI Studio container, PostgreSQL is unreachable on `localhost:5432`, so the backend mock fallback is active (`GET /api/v1/health` returns `{ status: "ok", database: "mocked" }`). All pages truthfully render their empty states and real error messages until a real PostgreSQL instance (e.g. AI Studio Cloud SQL) is provisioned and connected.
- **Push delivery**: `SettingsPage` lists and removes stored push subscriptions via the existing API, and clearly notes that automated server push delivery is not yet enabled.
- **Subject/section reorder UI**: The semester list in `AdminContentPage` includes Reorder glide arrows wired to `updateSemester({ displayOrder })`. Inline subject/section rename and reorder controls can be added the same way if desired.

## Fixes applied after review (Dec 29, 2026)

- **Backend regression reverted.** AI Studio had rewritten `backend/src/database/pool.js`, `config/env.js`, `server.js` and `health.routes.js` to force SSL on the database connection and to silently return empty results instead of erroring when the database is unreachable. Both are dangerous: the forced SSL would break a local, non-SSL PostgreSQL like the one this project runs against, and the silent-mock fallback would make a real outage look like empty data instead of a clear error. These four files were reverted to the tested originals; the one line in `auth.service.js` that depended on the mock flag was removed. Full backend suite re-run and passing: 19 unit, 34 integration.
- **Reading-time tracking fixed.** It previously counted wall-clock time (including while the tab was in the background) and had no way to save the last few seconds if the tab was closed outright. Replaced with `src/hooks/activeTimer.js` + `src/hooks/useTracking.js` (`useReadingTracker`), which counts only visible time and flushes with a `keepalive` request on tab close. 4 new unit tests.
- **Session/activity tracking added.** This was entirely missing, so the admin dashboard's "active users" figure never had data. `useActivitySession`, wired into `Layout.jsx`, starts a session for signed-in users and sends a heartbeat every 60 seconds using the existing `/me/sessions` endpoints.
- Root `npm run dev` now builds the frontend and starts the backend to serve it (AI Studio's single-port model). For local development with hot reload, run `npx vite` (port 3000) and `cd backend && npm run dev` (port 5000) in separate terminals, as before.
- Known, not urgent: 11 lint warnings (all `set-state-in-effect`, no errors); frontend bundle is large (~450 KB gzipped JS, plus a 1.3 MB PDF worker and sizeable banner images) and would benefit from code-splitting before launch.
