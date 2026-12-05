-- Migration 002: Enable pg_trgm and create GIN trigram indexes for site search
-- Note: CREATE EXTENSION IF NOT EXISTS pg_trgm requires PostgreSQL superuser
-- (or equivalent extension-creation privileges).

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_sites_name_en_trgm
    ON sites USING gin (name_en gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_sites_name_kn_trgm
    ON sites USING gin (name_kn gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_sites_short_desc_en_trgm
    ON sites USING gin (short_desc_en gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_sites_short_desc_kn_trgm
    ON sites USING gin (short_desc_kn gin_trgm_ops);
