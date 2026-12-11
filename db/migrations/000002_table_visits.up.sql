-- A visit is recorded each time a guest opens a table's page (scans its QR).
CREATE TABLE table_visits (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    venue_id    TEXT NOT NULL,
    table_label TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_table_visits_venue_time ON table_visits (venue_id, created_at);
