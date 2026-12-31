-- name: CreateMedia :exec
INSERT INTO media (id, storage_key, kind, mime_type, size, width, height, status)
VALUES ($1, $2, 'image', $3, $4, $5, $6, 'ready');

-- name: FindMedia :one
SELECT id, storage_key, mime_type, size, width, height, created_at FROM media WHERE id = $1 AND status = 'ready';
