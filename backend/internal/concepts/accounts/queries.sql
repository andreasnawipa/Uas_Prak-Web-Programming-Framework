-- name: Create :one
INSERT INTO users (id, name, email, password_hash, role) VALUES ($1,$2,$3,$4,$5) RETURNING *;
-- name: Get :one
SELECT * FROM users WHERE id = $1;
-- name: GetByEmail :one
SELECT * FROM users WHERE email = $1;
-- name: UpdateProfile :one
UPDATE users SET name = coalesce(sqlc.narg('name'), name), auto_save_scans = coalesce(sqlc.narg('auto_save_scans'), auto_save_scans), updated_at = now()
WHERE id = sqlc.arg('id') RETURNING *;
-- name: UpdateAccess :one
UPDATE users SET role = coalesce(sqlc.narg('role'), role), status = coalesce(sqlc.narg('status'), status), updated_at = now()
WHERE id = sqlc.arg('id') RETURNING *;
-- name: SetPassword :exec
UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1;
-- name: List :many
SELECT * FROM users
WHERE (sqlc.narg('q')::text IS NULL OR name ILIKE sqlc.narg('q') OR email ILIKE sqlc.narg('q'))
  AND (sqlc.narg('role')::text IS NULL OR role = sqlc.narg('role'))
  AND (sqlc.narg('status')::text IS NULL OR status = sqlc.narg('status'))
ORDER BY created_at DESC LIMIT sqlc.arg('lim') OFFSET sqlc.arg('off');
-- name: Count :one
SELECT count(*) FROM users
WHERE (sqlc.narg('q')::text IS NULL OR name ILIKE sqlc.narg('q') OR email ILIKE sqlc.narg('q'))
  AND (sqlc.narg('role')::text IS NULL OR role = sqlc.narg('role'))
  AND (sqlc.narg('status')::text IS NULL OR status = sqlc.narg('status'));
-- name: SearchIDs :many
SELECT id FROM users WHERE name ILIKE sqlc.arg('pattern')::text OR email ILIKE sqlc.arg('pattern')::text;
-- name: ByIDs :many
SELECT * FROM users WHERE id = ANY(sqlc.arg('ids')::text[]);
-- name: CreatedSince :many
SELECT created_at FROM users WHERE created_at >= $1;
