-- name: RecordVisit :exec
INSERT INTO table_visits (venue_id, table_label)
VALUES ($1, $2);

-- name: CountCallsSince :one
SELECT count(*) FROM service_calls
WHERE venue_id = $1 AND created_at >= sqlc.arg(since);

-- name: CountServedSince :one
SELECT count(*) FROM service_calls
WHERE venue_id = $1 AND status = 'served' AND created_at >= sqlc.arg(since);

-- name: CountOpenCalls :one
SELECT count(*) FROM service_calls
WHERE venue_id = $1 AND status IN ('waiting', 'accepted');

-- name: AvgResponseSecondsSince :one
SELECT COALESCE(avg(extract(epoch FROM (accepted_at - created_at))), 0)::float8
FROM service_calls
WHERE venue_id = $1 AND accepted_at IS NOT NULL AND created_at >= sqlc.arg(since);

-- name: BusiestHourSince :many
SELECT extract(hour FROM created_at)::int AS hour, count(*) AS calls
FROM service_calls
WHERE venue_id = $1 AND created_at >= sqlc.arg(since)
GROUP BY hour
ORDER BY calls DESC, hour ASC
LIMIT 1;

-- name: TopTableVisitsSince :many
SELECT table_label, count(*) AS visits
FROM table_visits
WHERE venue_id = $1 AND created_at >= sqlc.arg(since)
GROUP BY table_label
ORDER BY visits DESC
LIMIT 5;

-- name: CallsPerTableSince :many
SELECT table_label, count(*) AS calls
FROM service_calls
WHERE venue_id = $1 AND created_at >= sqlc.arg(since)
GROUP BY table_label;

-- name: CallsByHourSince :many
SELECT extract(hour FROM created_at)::int AS hour, count(*) AS calls
FROM service_calls
WHERE venue_id = $1 AND created_at >= sqlc.arg(since)
GROUP BY hour
ORDER BY hour ASC;
