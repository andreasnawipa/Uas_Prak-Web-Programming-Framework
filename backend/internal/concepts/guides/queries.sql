-- name: Check :exec
INSERT INTO guide_checks (user_id,guide_id,item_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING;
-- name: Uncheck :exec
DELETE FROM guide_checks WHERE user_id=$1 AND guide_id=$2 AND item_id=$3;
-- name: Checks :many
SELECT guide_id, item_id FROM guide_checks WHERE user_id = $1 ORDER BY checked_at;
-- name: Claim :execrows
INSERT INTO guide_claims (user_id, guide_id) VALUES ($1,$2) ON CONFLICT DO NOTHING;
-- name: Claims :many
SELECT guide_id FROM guide_claims WHERE user_id = $1;
