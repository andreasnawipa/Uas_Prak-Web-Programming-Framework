-- name: ListScenarios :many
SELECT * FROM scenarios ORDER BY created_at DESC, id;
-- name: ListActive :many
SELECT * FROM scenarios
WHERE is_active
  AND (sqlc.narg('category')::text IS NULL OR category_id = sqlc.narg('category'))
  AND (sqlc.narg('difficulty')::text IS NULL OR difficulty = sqlc.narg('difficulty'))
ORDER BY array_position(ARRAY['EASY','MEDIUM','HARD'], difficulty), created_at, id;
-- name: GetScenario :one
SELECT * FROM scenarios WHERE id = $1;
-- name: CreateScenario :one
INSERT INTO scenarios (id,title,description,category_id,difficulty,explanation,is_active) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *;
-- name: UpdateScenario :one
UPDATE scenarios SET title=$2, description=$3, category_id=$4, difficulty=$5, explanation=$6, is_active=$7, updated_at=now() WHERE id=$1 RETURNING *;
-- name: DeleteScenario :exec
DELETE FROM scenarios WHERE id = $1;
-- name: OptionsFor :many
SELECT * FROM scenario_options WHERE scenario_id = ANY(sqlc.arg('ids')::text[]) ORDER BY position;
-- name: AddOption :exec
INSERT INTO scenario_options (id,scenario_id,text,is_correct,feedback,position) VALUES ($1,$2,$3,$4,$5,$6);
-- name: UpdateOption :exec
UPDATE scenario_options SET text=$2, is_correct=$3, feedback=$4, position=$5 WHERE id=$1;
-- name: PruneOptions :exec
DELETE FROM scenario_options WHERE scenario_id = sqlc.arg('scenario_id') AND NOT (id = ANY(sqlc.arg('keep')::text[]));
-- name: CountActiveScenarios :one
SELECT count(*) FROM scenarios WHERE is_active;
-- name: CountByCategory :many
SELECT category_id, count(*) AS total FROM scenarios GROUP BY category_id;
-- name: CreateAttempt :exec
INSERT INTO attempts (id,user_id,scenario_id,option_id,is_correct,xp_awarded) VALUES ($1,$2,$3,$4,$5,$6);
-- name: HasRewarded :one
SELECT EXISTS (SELECT 1 FROM attempts WHERE user_id=$1 AND scenario_id=$2 AND xp_awarded > 0);
-- name: SolvedIDs :many
SELECT DISTINCT scenario_id FROM attempts WHERE user_id = $1 AND is_correct;
-- name: ListAttempts :many
SELECT a.id, a.is_correct, a.xp_awarded, a.created_at, s.id AS scenario_id, s.title, s.difficulty, s.category_id
FROM attempts a JOIN scenarios s ON s.id = a.scenario_id
WHERE a.user_id = sqlc.arg('user_id') ORDER BY a.created_at DESC LIMIT sqlc.arg('lim') OFFSET sqlc.arg('off');
-- name: UserStats :one
SELECT count(*) AS attempts, count(*) FILTER (WHERE is_correct) AS correct, count(DISTINCT scenario_id) FILTER (WHERE is_correct) AS solved
FROM attempts WHERE user_id = $1;
-- name: CountAttempts :one
SELECT count(*) FROM attempts;
-- name: CountAttemptsByUsers :many
SELECT user_id, count(*) AS total FROM attempts WHERE user_id = ANY(sqlc.arg('ids')::text[]) GROUP BY user_id;
-- name: AttemptCountsByScenario :many
SELECT scenario_id, count(*) AS total FROM attempts GROUP BY scenario_id;
-- name: AttemptTimesSince :many
SELECT created_at FROM attempts WHERE user_id = $1 AND created_at >= $2;
