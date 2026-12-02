-- Karnataka Heritage Portal — Stage 1 PostgreSQL Schema
-- Requires PostgreSQL 12+ with UTF-8 encoding (default in PostgreSQL).

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Users (authentication and role-based access control)
CREATE TABLE IF NOT EXISTS users (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(150) NOT NULL,
    email           VARCHAR(255) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    role            VARCHAR(20)  NOT NULL DEFAULT 'contributor'
                    CHECK (role IN ('visitor', 'contributor', 'admin')),
    language_pref   VARCHAR(5)   NOT NULL DEFAULT 'en'
                    CHECK (language_pref IN ('en', 'kn')),
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 2. Districts (all 31 districts of Karnataka, bilingual)
CREATE TABLE IF NOT EXISTS districts (
    id              SERIAL PRIMARY KEY,
    name_en         VARCHAR(100) NOT NULL UNIQUE,
    name_kn         VARCHAR(100) NOT NULL
);

-- 3. Categories (site / module categories, bilingual)
CREATE TABLE IF NOT EXISTS categories (
    id              SERIAL PRIMARY KEY,
    name_en         VARCHAR(100) NOT NULL,
    name_kn         VARCHAR(100) NOT NULL,
    module          VARCHAR(30)  NOT NULL DEFAULT 'heritage'
                    CHECK (module IN ('heritage', 'culture', 'cuisine', 'tourist')),
    UNIQUE (name_en, module)
);

-- 4. Sites (Heritage Explorer core)
CREATE TABLE IF NOT EXISTS sites (
    id              SERIAL PRIMARY KEY,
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
    cover_media_id  INTEGER,
    view_count      INTEGER      NOT NULL DEFAULT 0 CHECK (view_count >= 0),
    status          VARCHAR(20)  NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'approved', 'rejected')),
    submitted_by    INTEGER      REFERENCES users(id) ON DELETE SET NULL,
    reviewed_by     INTEGER      REFERENCES users(id) ON DELETE SET NULL,
    reject_reason   TEXT,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 5. Media (photos and future media linked to sites, events, culture, dishes)
CREATE TABLE IF NOT EXISTS media (
    id               SERIAL PRIMARY KEY,
    parent_type      VARCHAR(20)  NOT NULL DEFAULT 'site'
                     CHECK (parent_type IN ('site', 'culture', 'dish', 'event')),
    parent_id        INTEGER      NOT NULL,
    media_type       VARCHAR(20)  NOT NULL DEFAULT 'image'
                     CHECK (media_type IN ('image', 'pdf', 'audio', 'video_link')),
    file_path        TEXT,
    url              TEXT,
    title_en         VARCHAR(200),
    title_kn         VARCHAR(200),
    year             VARCHAR(20),
    source           VARCHAR(255),
    contributor_name VARCHAR(150),
    licence          VARCHAR(100),
    consent_given    BOOLEAN      NOT NULL DEFAULT FALSE,
    is_cover         BOOLEAN      NOT NULL DEFAULT FALSE,
    status           VARCHAR(20)  NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'approved', 'rejected')),
    uploaded_by      INTEGER      REFERENCES users(id) ON DELETE SET NULL,
    reviewed_by      INTEGER      REFERENCES users(id) ON DELETE SET NULL,
    reject_reason    TEXT,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CHECK (file_path IS NOT NULL OR url IS NOT NULL)
);

-- Add cover_media_id foreign key after media table exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_sites_cover_media'
    ) THEN
        ALTER TABLE sites
            ADD CONSTRAINT fk_sites_cover_media
            FOREIGN KEY (cover_media_id) REFERENCES media(id) ON DELETE SET NULL;
    END IF;
END $$;

-- 6. Events (Festival Calendar & cultural events)
CREATE TABLE IF NOT EXISTS events (
    id              SERIAL PRIMARY KEY,
    title_en        VARCHAR(200) NOT NULL,
    title_kn        VARCHAR(200),
    description_en  TEXT,
    description_kn  TEXT,
    district_id     INTEGER      NOT NULL REFERENCES districts(id) ON DELETE RESTRICT,
    start_date      DATE         NOT NULL,
    end_date        DATE,
    location        VARCHAR(255),
    site_id         INTEGER      REFERENCES sites(id) ON DELETE SET NULL,
    is_festival     BOOLEAN      NOT NULL DEFAULT FALSE,
    status          VARCHAR(20)  NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'approved', 'rejected')),
    submitted_by    INTEGER      REFERENCES users(id) ON DELETE SET NULL,
    reviewed_by     INTEGER      REFERENCES users(id) ON DELETE SET NULL,
    reject_reason   TEXT,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CHECK (end_date IS NULL OR end_date >= start_date)
);

-- 7. Moderation Log (audit trail for admin approvals and rejections)
CREATE TABLE IF NOT EXISTS moderation_log (
    id              SERIAL PRIMARY KEY,
    item_type       VARCHAR(20)  NOT NULL
                    CHECK (item_type IN ('site', 'media', 'event', 'culture', 'dish')),
    item_id         INTEGER      NOT NULL,
    action          VARCHAR(20)  NOT NULL
                    CHECK (action IN ('approved', 'rejected')),
    reason          TEXT,
    moderator_id    INTEGER      NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Indexes for filtering, joins, and lookups
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_sites_district_id   ON sites (district_id);
CREATE INDEX IF NOT EXISTS idx_sites_category_id   ON sites (category_id);
CREATE INDEX IF NOT EXISTS idx_sites_status        ON sites (status);
CREATE INDEX IF NOT EXISTS idx_sites_submitted_by  ON sites (submitted_by);

CREATE INDEX IF NOT EXISTS idx_media_parent        ON media (parent_type, parent_id);
CREATE INDEX IF NOT EXISTS idx_media_status        ON media (status);
CREATE INDEX IF NOT EXISTS idx_media_uploaded_by   ON media (uploaded_by);

CREATE INDEX IF NOT EXISTS idx_events_district_id  ON events (district_id);
CREATE INDEX IF NOT EXISTS idx_events_site_id      ON events (site_id);
CREATE INDEX IF NOT EXISTS idx_events_status       ON events (status);
CREATE INDEX IF NOT EXISTS idx_events_start_date   ON events (start_date);

CREATE INDEX IF NOT EXISTS idx_moderation_log_item ON moderation_log (item_type, item_id);
CREATE INDEX IF NOT EXISTS idx_moderation_log_mod  ON moderation_log (moderator_id);

-- ============================================================================
-- pg_trgm GIN indexes for fast bilingual ILIKE search
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_sites_name_en_trgm
    ON sites USING gin (name_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_sites_name_kn_trgm
    ON sites USING gin (name_kn gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_sites_short_desc_en_trgm
    ON sites USING gin (short_desc_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_sites_short_desc_kn_trgm
    ON sites USING gin (short_desc_kn gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_sites_history_en_trgm
    ON sites USING gin (history_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_sites_history_kn_trgm
    ON sites USING gin (history_kn gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_events_title_en_trgm
    ON events USING gin (title_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_events_title_kn_trgm
    ON events USING gin (title_kn gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_events_description_en_trgm
    ON events USING gin (description_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_events_description_kn_trgm
    ON events USING gin (description_kn gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_districts_name_en_trgm
    ON districts USING gin (name_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_districts_name_kn_trgm
    ON districts USING gin (name_kn gin_trgm_ops);
