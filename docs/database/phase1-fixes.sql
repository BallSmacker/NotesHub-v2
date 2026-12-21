BEGIN;

-- Align columns with the master design
ALTER TABLE subjects
    ADD COLUMN display_order INTEGER NOT NULL DEFAULT 0;

ALTER TABLE subjects
    ALTER COLUMN display_order DROP DEFAULT;

ALTER TABLE resources
    RENAME COLUMN uploaded_at TO updated_at;

ALTER TABLE analytics_events
    RENAME COLUMN event_id TO event_type;

-- Hierarchy indexes
CREATE INDEX idx_subjects_semester_id ON subjects(semester_id);
CREATE INDEX idx_sections_subject_id ON sections(subject_id);
CREATE INDEX idx_resources_section_id ON resources(section_id);
CREATE INDEX idx_resources_created_at ON resources(created_at);

-- Bookmark indexes
CREATE INDEX idx_bookmarks_user_id ON bookmarks(user_id);
CREATE INDEX idx_bookmarks_resource_id ON bookmarks(resource_id);

-- Download indexes
CREATE INDEX idx_downloads_user_id ON downloads(user_id);
CREATE INDEX idx_downloads_resource_id ON downloads(resource_id);
CREATE INDEX idx_downloads_created_at ON downloads(created_at);

-- Resource view indexes
CREATE INDEX idx_resource_views_user_id ON resource_views(user_id);
CREATE INDEX idx_resource_views_resource_id ON resource_views(resource_id);
CREATE INDEX idx_resource_views_started_at ON resource_views(started_at);

-- Notification indexes
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_is_read ON notifications(is_read);
CREATE INDEX idx_notifications_created_at ON notifications(created_at);

-- Push subscription index
CREATE INDEX idx_push_subscriptions_user_id
    ON push_subscriptions(user_id);

-- Analytics indexes
CREATE INDEX idx_analytics_events_user_id ON analytics_events(user_id);
CREATE INDEX idx_analytics_events_event_type ON analytics_events(event_type);
CREATE INDEX idx_analytics_events_created_at ON analytics_events(created_at);

-- Audit log indexes
CREATE INDEX idx_audit_logs_admin_user_id ON audit_logs(admin_user_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);

COMMIT;
