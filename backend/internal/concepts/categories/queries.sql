-- name: List :many
SELECT * FROM scam_categories ORDER BY name;
-- name: Get :one
SELECT * FROM scam_categories WHERE id = $1;
-- name: Create :one
INSERT INTO scam_categories (id, slug, name, description, is_active) VALUES ($1,$2,$3,$4,$5) RETURNING *;
-- name: Update :one
UPDATE scam_categories SET name = $2, description = $3, is_active = $4 WHERE id = $1 RETURNING *;
-- name: Delete :exec
DELETE FROM scam_categories WHERE id = $1;
-- name: SlugExists :one
SELECT EXISTS (SELECT 1 FROM scam_categories WHERE slug = $1);
