-- Migration 005: Site revisions table for approved site edit re-approval workflow

CREATE TABLE IF NOT EXISTS site_revisions (
    id              SERIAL PRIMARY KEY,
    site_id         INTEGER      NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
    submitted_by    INTEGER      REFERENCES users(id) ON DELETE SET NULL,
    reviewed_by     INTEGER      REFERENCES users(id) ON DELETE SET NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'approved', 'rejected')),
    reject_reason   TEXT,
    name_en         VARCHAR(200) NOT NULL,
    name_kn         VARCHAR(200),
    short_desc_en   TEXT         NOT NULL,
    short_desc_kn   TEXT,
    history_en      TEXT,
    history_kn      TEXT,
    category_id     INTEGER      NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    district_id     INTEGER      NOT NULL REFERENCES districts(id)  ON DELETE RESTRICT,
    latitude        DECIMAL(9, 6),
    longitude       DECIMAL(9, 6),
    address         TEXT,
    era_or_year     VARCHAR(100),
    maps_link       TEXT,
    is_famous       BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_revisions_site_id
    ON site_revisions (site_id);
CREATE INDEX IF NOT EXISTS idx_site_revisions_status
    ON site_revisions (status);
CREATE INDEX IF NOT EXISTS idx_site_revisions_submitted_by
    ON site_revisions (submitted_by);

CREATE UNIQUE INDEX IF NOT EXISTS uq_site_revisions_one_pending_per_site
    ON site_revisions (site_id)
    WHERE status = 'pending';

ALTER TABLE moderation_log
    DROP CONSTRAINT IF EXISTS moderation_log_item_type_check;
ALTER TABLE moderation_log
    ADD CONSTRAINT moderation_log_item_type_check
    CHECK (item_type IN ('site', 'site_revision', 'media', 'event', 'culture', 'dish'));

ALTER TABLE moderation_log
    DROP CONSTRAINT IF EXISTS moderation_log_action_check;
ALTER TABLE moderation_log
    ADD CONSTRAINT moderation_log_action_check
    CHECK (action IN ('approved', 'rejected', 'edited'));
