CREATE TABLE service_calls (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    venue_id    TEXT NOT NULL,
    table_label TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'waiting',
    accepted_by TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    accepted_at TIMESTAMPTZ
);

-- Fast lookup of the calls that still need a waiter.
CREATE INDEX idx_service_calls_venue_active
    ON service_calls (venue_id)
    WHERE status = 'waiting';
