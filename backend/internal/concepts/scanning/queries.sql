-- name: ActiveRules :many
SELECT * FROM detection_rules WHERE is_active ORDER BY category, name;
-- name: ListRules :many
SELECT * FROM detection_rules
WHERE (sqlc.narg('q')::text IS NULL OR name ILIKE sqlc.narg('q') OR explanation ILIKE sqlc.narg('q'))
  AND (sqlc.narg('category')::text IS NULL OR category = sqlc.narg('category'))
  AND (sqlc.narg('active')::boolean IS NULL OR is_active = sqlc.narg('active'))
ORDER BY category, name;
-- name: GetRule :one
SELECT * FROM detection_rules WHERE id = $1;
-- name: CreateRule :one
INSERT INTO detection_rules (id,name,category,type,pattern,severity,weight,explanation,is_active)
VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *;
-- name: UpdateRule :one
UPDATE detection_rules SET name=$2, category=$3, type=$4, pattern=$5, severity=$6, weight=$7, explanation=$8, is_active=$9, updated_at=now()
WHERE id=$1 RETURNING *;
-- name: DeleteRule :exec
DELETE FROM detection_rules WHERE id = $1;
-- name: CountActiveRules :one
SELECT count(*) FROM detection_rules WHERE is_active;

-- name: CreateScan :one
INSERT INTO scans (id,user_id,title,risk_score,risk_level,text_length,original_text,raw_text_consent,xp_awarded)
VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *;
-- name: AddIndicator :exec
INSERT INTO scan_indicators (id,scan_id,rule_id,name,category,severity,weight,explanation) VALUES ($1,$2,$3,$4,$5,$6,$7,$8);
-- name: ListScans :many
SELECT * FROM scans s
WHERE s.user_id = sqlc.arg('user_id')
  AND (sqlc.narg('risk')::text IS NULL OR s.risk_level = sqlc.narg('risk'))
  AND (sqlc.narg('from_at')::timestamptz IS NULL OR s.created_at >= sqlc.narg('from_at'))
  AND (sqlc.narg('to_at')::timestamptz IS NULL OR s.created_at < sqlc.narg('to_at'))
  AND (sqlc.narg('q')::text IS NULL OR s.title ILIKE sqlc.narg('q')
       OR EXISTS (SELECT 1 FROM scan_indicators i WHERE i.scan_id = s.id AND i.name ILIKE sqlc.narg('q')))
ORDER BY
  CASE WHEN sqlc.arg('sort')::text = 'score_desc' THEN s.risk_score END DESC,
  CASE WHEN sqlc.arg('sort')::text = 'score_asc' THEN s.risk_score END ASC,
  CASE WHEN sqlc.arg('sort')::text = 'oldest' THEN s.created_at END ASC,
  s.created_at DESC
LIMIT sqlc.arg('lim') OFFSET sqlc.arg('off');
-- name: CountScans :one
SELECT count(*) FROM scans s
WHERE s.user_id = sqlc.arg('user_id')
  AND (sqlc.narg('risk')::text IS NULL OR s.risk_level = sqlc.narg('risk'))
  AND (sqlc.narg('from_at')::timestamptz IS NULL OR s.created_at >= sqlc.narg('from_at'))
  AND (sqlc.narg('to_at')::timestamptz IS NULL OR s.created_at < sqlc.narg('to_at'))
  AND (sqlc.narg('q')::text IS NULL OR s.title ILIKE sqlc.narg('q')
       OR EXISTS (SELECT 1 FROM scan_indicators i WHERE i.scan_id = s.id AND i.name ILIKE sqlc.narg('q')));
-- name: IndicatorsFor :many
SELECT * FROM scan_indicators WHERE scan_id = ANY(sqlc.arg('ids')::text[]) ORDER BY weight DESC, name;
-- name: GetOwnedScan :one
SELECT * FROM scans WHERE id = $1 AND user_id = $2;
-- name: DeleteOwnedScan :execrows
DELETE FROM scans WHERE id = $1 AND user_id = $2;
-- name: CountXPScansSince :one
SELECT count(*) FROM scans WHERE user_id = $1 AND xp_awarded > 0 AND created_at >= $2;
-- name: CountByRisk :many
SELECT risk_level, count(*) AS total FROM scans WHERE (sqlc.narg('user_id')::text IS NULL OR user_id = sqlc.narg('user_id')) GROUP BY risk_level;
-- name: CountByUsers :many
SELECT user_id, count(*) AS total FROM scans WHERE user_id = ANY(sqlc.arg('ids')::text[]) GROUP BY user_id;
-- name: RecentScans :many
SELECT * FROM scans WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2;
-- name: ScanTimesSince :many
SELECT created_at FROM scans WHERE (sqlc.narg('user_id')::text IS NULL OR user_id = sqlc.narg('user_id')) AND created_at >= sqlc.arg('since');
