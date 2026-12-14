-- name: Create :one
INSERT INTO reports (id,user_id,category_id,title,description,incident_date,xp_awarded,evidence_path,evidence_name,evidence_mime,evidence_size)
VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *;
-- name: Get :one
SELECT * FROM reports WHERE id = $1;
-- name: List :many
SELECT * FROM reports
WHERE (sqlc.narg('owner')::text IS NULL OR user_id = sqlc.narg('owner'))
  AND (sqlc.narg('status')::text IS NULL OR status = sqlc.narg('status'))
  AND (sqlc.narg('category')::text IS NULL OR category_id = sqlc.narg('category'))
  AND (sqlc.narg('q')::text IS NULL OR title ILIKE sqlc.narg('q') OR user_id = ANY(sqlc.arg('match_users')::text[]))
ORDER BY CASE WHEN sqlc.arg('by_status')::boolean THEN array_position(ARRAY['PENDING','UNDER_REVIEW','VERIFIED','REJECTED','CLOSED'], status) END, created_at DESC
LIMIT sqlc.arg('lim') OFFSET sqlc.arg('off');
-- name: Count :one
SELECT count(*) FROM reports
WHERE (sqlc.narg('owner')::text IS NULL OR user_id = sqlc.narg('owner'))
  AND (sqlc.narg('status')::text IS NULL OR status = sqlc.narg('status'))
  AND (sqlc.narg('category')::text IS NULL OR category_id = sqlc.narg('category'))
  AND (sqlc.narg('q')::text IS NULL OR title ILIKE sqlc.narg('q') OR user_id = ANY(sqlc.arg('match_users')::text[]));
-- name: Review :exec
UPDATE reports SET status=$2, admin_note=$3, reviewed_by_id=$4, reviewed_at=now(), updated_at=now() WHERE id=$1;
-- name: CountXPSince :one
SELECT count(*) FROM reports WHERE user_id = $1 AND xp_awarded > 0 AND created_at >= $2;
-- name: CountByStatus :many
SELECT status, count(*) AS total FROM reports GROUP BY status;
-- name: CountByCategory :many
SELECT category_id, count(*) AS total FROM reports GROUP BY category_id;
-- name: CountByUsers :many
SELECT user_id, count(*) AS total FROM reports WHERE user_id = ANY(sqlc.arg('ids')::text[]) GROUP BY user_id;
-- name: CreatedSince :many
SELECT created_at FROM reports WHERE created_at >= $1;
