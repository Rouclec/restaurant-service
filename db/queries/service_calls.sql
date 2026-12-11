-- name: CreateServiceCall :one
INSERT INTO service_calls (venue_id, table_label)
VALUES ($1, $2)
RETURNING *;

-- name: AcceptServiceCall :one
-- Atomic claim: only a still-'waiting' row is updated, so concurrent
-- accepts race on the row and exactly one wins (others match no row).
UPDATE service_calls
SET status = 'accepted',
    accepted_by = $3,
    accepted_at = now()
WHERE id = $2
  AND venue_id = $1
  AND status = 'waiting'
RETURNING *;

-- name: ListActiveServiceCalls :many
SELECT * FROM service_calls
WHERE venue_id = $1
  AND status = 'waiting'
ORDER BY created_at ASC;

-- name: ServeServiceCall :one
-- Only an accepted call can be served; the status guard makes it safe.
UPDATE service_calls
SET status = 'served'
WHERE id = $2
  AND venue_id = $1
  AND status = 'accepted'
RETURNING *;
