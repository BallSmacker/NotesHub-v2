-- Phase 9 migration (additive, idempotent). Run once as the database owner:
--   sudo -u postgres psql -d noteshub_v2 -f docs/database/phase9-migration.sql
BEGIN;
-- Fast "my unread notifications" listing and badge count.
CREATE INDEX IF NOT EXISTS idx_notifications_user_read_created ON notifications (user_id, is_read, created_at DESC);
-- One row per (user, provider, token); md5 keeps the index small for long tokens.
CREATE UNIQUE INDEX IF NOT EXISTS idx_push_subscriptions_user_provider_token ON push_subscriptions (user_id, provider, md5(token));
COMMIT;
