-- Phase 6–8 migration (additive and idempotent). Run once as the database owner/superuser:
--   sudo -u postgres psql -d noteshub_v2 -f docs/database/phase6-8-migration.sql
-- Prerequisite: schema.sql and phase1-fixes.sql already applied.
BEGIN;

-- Leaderboard privacy: participating by default, users may opt out.
ALTER TABLE users ADD COLUMN IF NOT EXISTS leaderboard_opt_out BOOLEAN NOT NULL DEFAULT FALSE;

-- Indexes supporting student features (dedupe lookups, history listings, leaderboard).
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_open ON user_sessions (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_resource_views_user_resource_started ON resource_views (user_id, resource_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_downloads_user_resource_created ON downloads (user_id, resource_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookmarks_user_created ON bookmarks (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_resources_section_created ON resources (section_id, created_at DESC);

COMMIT;
