-- name: FindUser :one
SELECT id, username, password_hash FROM users WHERE username = $1;

-- name: CreateUser :exec
INSERT INTO users (id, username, password_hash) VALUES ($1, $2, $3);

-- name: SetPassword :one
UPDATE users SET password_hash = $2, updated_at = now() WHERE username = $1 RETURNING id;

-- name: CreateSession :exec
INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3);

-- name: FindSession :one
SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id
WHERE s.token_hash = $1 AND s.expires_at > sqlc.arg(at);

-- name: DeleteSession :exec
DELETE FROM sessions WHERE token_hash = $1;

-- name: DeleteUserSessions :exec
DELETE FROM sessions WHERE user_id = $1;

-- name: DeleteExpiredSessions :exec
DELETE FROM sessions WHERE expires_at <= sqlc.arg(at);
