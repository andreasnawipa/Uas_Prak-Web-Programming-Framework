-- name: Record :exec
INSERT INTO admin_logs (id,admin_id,action,target_type,target_id,details,ip_address) VALUES ($1,$2,$3,$4,$5,$6,$7);
-- name: List :many
SELECT * FROM admin_logs
WHERE (sqlc.narg('action')::text IS NULL OR action = sqlc.narg('action'))
  AND (sqlc.narg('q')::text IS NULL OR target_type ILIKE sqlc.narg('q') OR admin_id = ANY(sqlc.arg('match_admins')::text[]))
ORDER BY created_at DESC LIMIT sqlc.arg('lim') OFFSET sqlc.arg('off');
-- name: Count :one
SELECT count(*) FROM admin_logs
WHERE (sqlc.narg('action')::text IS NULL OR action = sqlc.narg('action'))
  AND (sqlc.narg('q')::text IS NULL OR target_type ILIKE sqlc.narg('q') OR admin_id = ANY(sqlc.arg('match_admins')::text[]));
-- name: Actions :many
SELECT DISTINCT action FROM admin_logs ORDER BY action;
