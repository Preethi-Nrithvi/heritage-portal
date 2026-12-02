# Entity-Relationship Diagram (Stage 1)

This ER diagram covers the seven Stage 1 PostgreSQL tables defined in [schema.sql](file:///c:/Users/preet/proj%20new/heritage-portal/backend/schema.sql).

```mermaid
erDiagram
    users {
        int id PK
        varchar name
        varchar email UK
        varchar password_hash
        varchar role "visitor | contributor | admin"
        varchar language_pref "en | kn"
        boolean is_active
        timestamptz created_at
    }

    districts {
        int id PK
        varchar name_en UK
        varchar name_kn
    }

    categories {
        int id PK
        varchar name_en
        varchar name_kn
        varchar module "heritage | culture | cuisine | tourist"
    }

    sites {
        int id PK
        varchar name_en
        varchar name_kn
        text short_desc_en
        text short_desc_kn
        text history_en
        text history_kn
        int category_id FK
        int district_id FK
        decimal latitude
        decimal longitude
        text address
        varchar era_or_year
        text maps_link
        boolean is_famous
        int cover_media_id FK "nullable"
        int view_count
        varchar status "pending | approved | rejected"
        int submitted_by FK "nullable"
        int reviewed_by FK "nullable"
        text reject_reason
        timestamptz created_at
        timestamptz updated_at
    }

    media {
        int id PK
        varchar parent_type "site | culture | dish | event"
        int parent_id "logical FK to parent table"
        varchar media_type "image | pdf | audio | video_link"
        text file_path
        text url
        varchar title_en
        varchar title_kn
        varchar year
        varchar source
        varchar contributor_name
        varchar licence
        boolean consent_given
        boolean is_cover
        varchar status "pending | approved | rejected"
        int uploaded_by FK "nullable"
        int reviewed_by FK "nullable"
        text reject_reason
        timestamptz created_at
    }

    events {
        int id PK
        varchar title_en
        varchar title_kn
        text description_en
        text description_kn
        int district_id FK
        date start_date
        date end_date
        varchar location
        int site_id FK "nullable"
        boolean is_festival
        varchar status "pending | approved | rejected"
        int submitted_by FK "nullable"
        int reviewed_by FK "nullable"
        text reject_reason
        timestamptz created_at
        timestamptz updated_at
    }

    moderation_log {
        int id PK
        varchar item_type "site | media | event | culture | dish"
        int item_id "logical FK to moderated item"
        varchar action "approved | rejected"
        text reason
        int moderator_id FK
        timestamptz created_at
    }

    districts ||--o{ sites : "has"
    categories ||--o{ sites : "classifies"
    districts ||--o{ events : "hosts"
    sites ||--o{ events : "linked to (optional)"

    users ||--o{ sites : "submits"
    users ||--o{ sites : "reviews"
    users ||--o{ media : "uploads"
    users ||--o{ media : "reviews"
    users ||--o{ events : "submits"
    users ||--o{ events : "reviews"
    users ||--o{ moderation_log : "moderates"

    media |o--o| sites : "cover image for"
```

## Notes

- **Polymorphic references**: `media.parent_id` (scoped by `media.parent_type`) and `moderation_log.item_id` (scoped by `moderation_log.item_type`) are logical foreign keys so the same tables work across `sites`, `events`, and Stage 2 entities (`culture_entries`, `dishes`) without schema redesign.
- **Circular reference handling**: `sites.cover_media_id` is added via `ALTER TABLE` after `media` is created, with `ON DELETE SET NULL`.
- **Search**: `pg_trgm` GIN indexes are defined on bilingual `name_*`, `short_desc_*`, `history_*`, `title_*`, and `description_*` columns for fast `ILIKE` search.
