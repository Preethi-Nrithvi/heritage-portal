-- Migration 006: Create culture_entries table and indexes
-- Note: CREATE EXTENSION IF NOT EXISTS pg_trgm requires PostgreSQL superuser
-- (or equivalent extension-creation privileges).

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS culture_entries (
    id              SERIAL PRIMARY KEY,
    type            VARCHAR(20)  NOT NULL
                    CHECK (type IN ('food', 'dance', 'folk_art', 'belief')),
    title_en        VARCHAR(200) NOT NULL,
    title_kn        VARCHAR(200),
    description_en  TEXT         NOT NULL,
    description_kn  TEXT,
    district_id     INTEGER      NOT NULL REFERENCES districts(id) ON DELETE RESTRICT,
    ingredients     TEXT,
    source          TEXT         NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'approved', 'rejected')),
    reject_reason   TEXT,
    submitted_by    INTEGER      REFERENCES users(id) ON DELETE SET NULL,
    reviewed_by     INTEGER      REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_culture_entries_type
    ON culture_entries (type);

CREATE INDEX IF NOT EXISTS idx_culture_entries_status
    ON culture_entries (status);

CREATE INDEX IF NOT EXISTS idx_culture_entries_district_id
    ON culture_entries (district_id);

CREATE INDEX IF NOT EXISTS idx_culture_entries_submitted_by
    ON culture_entries (submitted_by);

CREATE INDEX IF NOT EXISTS idx_culture_entries_title_en_trgm
    ON culture_entries USING gin (title_en gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_culture_entries_title_kn_trgm
    ON culture_entries USING gin (title_kn gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_culture_entries_description_en_trgm
    ON culture_entries USING gin (description_en gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_culture_entries_description_kn_trgm
    ON culture_entries USING gin (description_kn gin_trgm_ops);
