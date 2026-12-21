# NotesHub V2 — Architecture

## 1. Project Overview

NotesHub V2 is a security-focused, mobile-first academic resource platform.

Students will be able to discover, preview, bookmark, and download academic PDF resources. Administrators will manage academic hierarchy, resources, users, notifications, and analytics.

The system is designed to be maintainable, secure, and deployable with a ₹0 budget.

## 2. Technology Stack

### Frontend
- React
- Vite
- Tailwind CSS v4
- React Router
- Axios
- Lucide React
- Motion
- Recharts

### Backend
- Node.js
- Express
- PostgreSQL client (`pg`)
- Helmet
- CORS
- dotenv

### Database
- PostgreSQL
- Database name: `noteshub_v2`
- Application database role: `noteshub_app`

### Development Environment
- Operating system: Arch Linux
- Backend development server: port 5000
- Frontend development server: port 5173
- API prefix: `/api/v1`

## 3. High-Level Architecture

The intended request flow is:

```text
Student / Administrator
          |
          v
   React Frontend
          |
          | HTTP requests
          v
   Express REST API
          |
          | SQL queries
          v
      PostgreSQL

Express API
     |
     v
Private PDF Storage
(planned integration)
```

The frontend communicates with the backend through HTTP APIs. The backend validates requests, enforces authorization, and interacts with PostgreSQL.

The frontend must never connect directly to PostgreSQL or determine administrator privileges on its own.

## 4. Frontend Structure

The frontend source is organized around these areas:

- `components/` — reusable UI components
- `layouts/` — shared page layouts
- `pages/` — route-level pages
- `services/` — API communication
- `hooks/` — reusable React hooks
- `utils/` — utility functions
- `lib/` — shared libraries and configuration

The frontend currently provides the initial application skeleton. Complete application screens and API integrations remain future implementation work.

## 5. Backend Structure

The backend currently includes:

- `src/config/env.js` — environment configuration
- `src/database/pool.js` — PostgreSQL connection pool
- `src/routes/health.routes.js` — database health endpoint
- `src/server.js` — Express application setup and middleware
- `storage/pdfs/` — local PDF storage directory reserved for development

The server uses Helmet, configured CORS, JSON request-body limits, a 404 handler, and centralized error handling.

The health endpoint is:

`GET /api/v1/health`

It checks database connectivity and returns the service status.

## 6. Database Architecture

The database uses a relational model with foreign keys and indexes.

The academic resource hierarchy is:

```text
Semester
   |
   v
Subject
   |
   v
Section
   |
   v
Resource
```

The hierarchy is database-driven. Semester, subject, and section values must not be hardcoded into the frontend.

The schema currently contains 14 tables:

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

Database SQL files are maintained in `docs/database/`.

- `schema.sql` — database schema definition
- `phase1-fixes.sql` — schema corrections and additional indexes

## 7. Authentication and Authorization

Authentication and authorization are planned backend responsibilities.

The intended design includes:

- Password hashing
- Hashed account-recovery codes
- Short-lived access tokens
- Secure refresh tokens with rotation and revocation
- HttpOnly refresh-token cookies
- Server-side role enforcement

The application has two roles: `user` and `admin`.

Users cannot upload resources or manage academic hierarchy. Administrator privileges must be verified by the backend, never trusted from client-supplied data.

These features must be implemented and tested before being considered complete.

## 8. Resource Storage

Academic PDFs will use private storage with controlled access.

The intended flow is:

1. An administrator selects the academic hierarchy.
2. The backend validates the uploaded PDF.
3. The file is stored privately.
4. Resource metadata is recorded in PostgreSQL.
5. Authorized users access the resource through controlled delivery.

Private storage, upload handling, and authorized backend-controlled PDF delivery are planned features, not yet implemented.

## 9. Security Principles

- Keep database credentials in environment variables.
- Never commit `.env` files or secrets.
- Validate incoming requests.
- Use parameterized SQL queries.
- Enforce permissions on the backend.
- Restrict CORS to configured frontend origins.
- Keep academic PDFs private by default.
- Avoid exposing sensitive information in API errors.
- Test authentication, authorization, and file-access controls.

## 10. Deployment Direction

The deployment target is a free-tier-first architecture:

- Frontend: Vercel or an equivalent free host
- Backend: a suitable free Node.js host
- Database: Supabase PostgreSQL
- PDF storage: Supabase Storage
- Realtime functionality: Supabase Realtime, if suitable

Provider limits and availability must be rechecked before deployment.

## 11. Current Implementation Status

### Implemented
- React/Vite frontend skeleton
- Express backend foundation
- Environment configuration
- PostgreSQL connection pool
- Health-check route
- Initial PostgreSQL schema with 14 tables
- Schema correction migration
- Database indexes
- Documentation directory structure

### Planned
- Authentication and account recovery
- Authorization middleware
- Academic hierarchy and resource APIs
- Private PDF upload and delivery
- Student features
- Notifications and analytics
- Administrator dashboard
- Comprehensive testing
- Production deployment
- PWA support

## 12. Architectural Constraints

- Keep NotesHub V1 untouched.
- Do not add AI features to V2.
- Keep the academic hierarchy dynamic.
- Build the website before PWA or mobile packaging.
- Prefer maintainable solutions over unnecessary complexity.
- Keep infrastructure costs within the ₹0 budget.
