-- name: AddXP :one
INSERT INTO progress (user_id, xp) VALUES ($1, $2)
ON CONFLICT (user_id) DO UPDATE SET xp = progress.xp + excluded.xp, updated_at = now() RETURNING xp;
-- name: XPByUsers :many
SELECT user_id, xp FROM progress WHERE user_id = ANY(sqlc.arg('ids')::text[]);
-- name: ListAchievements :many
SELECT key, unlocked_at FROM achievements WHERE user_id = $1 ORDER BY unlocked_at DESC;
-- name: Unlock :execrows
INSERT INTO achievements (user_id, key) VALUES ($1, $2) ON CONFLICT DO NOTHING;
