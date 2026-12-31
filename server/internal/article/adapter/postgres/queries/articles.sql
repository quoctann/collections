-- name: ListPublished :many
SELECT a.id, a.slug, a.published_at, c.title, c.genre, c.featured, c.minutes, c.length_label
FROM articles a
JOIN article_contents c ON c.article_id = a.id AND c.kind = 'published'
WHERE a.status = 'published'
ORDER BY a.published_at DESC, a.id DESC;

-- name: FindPublished :one
SELECT a.id, a.slug, a.published_at, sqlc.embed(c)
FROM article_slugs s
JOIN articles a ON a.id = s.article_id
JOIN article_contents c ON c.article_id = a.id AND c.kind = 'published'
WHERE s.slug = $1 AND a.status = 'published';

-- name: ListArticles :many
SELECT a.id, a.slug, a.status, a.published_at,
  d.title, d.genre, d.featured, d.minutes, d.length_label, d.updated_at,
  (p.updated_at IS DISTINCT FROM d.updated_at)::boolean AS has_unpublished_changes
FROM articles a
JOIN article_contents d ON d.article_id = a.id AND d.kind = 'draft'
LEFT JOIN article_contents p ON p.article_id = a.id AND p.kind = 'published'
ORDER BY d.updated_at DESC;

-- name: GetArticle :one
SELECT a.id, a.slug, a.status, a.published_at, sqlc.embed(d),
  (p.updated_at IS DISTINCT FROM d.updated_at)::boolean AS has_unpublished_changes
FROM articles a
JOIN article_contents d ON d.article_id = a.id AND d.kind = 'draft'
LEFT JOIN article_contents p ON p.article_id = a.id AND p.kind = 'published'
WHERE a.id = $1;

-- name: CreateArticle :exec
INSERT INTO articles (id, status) VALUES ($1, 'draft');

-- name: CreateDraft :exec
INSERT INTO article_contents (article_id, kind, title, genre, featured, drop_cap, summary, cover_media_id, minutes, length_label, body, updated_at)
VALUES ($1, 'draft', $2, $3, $4, $5, $6, $7, $8, $9, $10, clock_timestamp());

-- name: SaveDraft :execrows
-- The new time is always later than the one it replaces, so two saves never look the same.
UPDATE article_contents
SET title = $2, genre = $3, featured = $4, drop_cap = $5, summary = $6, cover_media_id = $7,
  minutes = $8, length_label = $9, body = $10,
  updated_at = greatest(clock_timestamp(), updated_at + interval '1 microsecond')
WHERE article_id = $1 AND kind = 'draft' AND updated_at = sqlc.arg(read_at);

-- name: ArticleExists :one
SELECT EXISTS (SELECT 1 FROM articles WHERE id = $1);

-- name: LockDraft :one
SELECT updated_at FROM article_contents WHERE article_id = $1 AND kind = 'draft' FOR UPDATE;

-- name: ClaimSlug :one
-- Returns the owner of the slug: this article, or the one that took it first.
INSERT INTO article_slugs (slug, article_id) VALUES ($1, $2)
ON CONFLICT (slug) DO UPDATE SET slug = excluded.slug
RETURNING article_id;

-- name: CopyDraftToPublished :exec
INSERT INTO article_contents (article_id, kind, title, genre, featured, drop_cap, summary, cover_media_id, minutes, length_label, body, updated_at)
SELECT article_id, 'published', title, genre, featured, drop_cap, summary, cover_media_id, minutes, length_label, body, updated_at
FROM article_contents d WHERE d.article_id = $1 AND d.kind = 'draft'
ON CONFLICT (article_id, kind) DO UPDATE
SET title = excluded.title, genre = excluded.genre, featured = excluded.featured, drop_cap = excluded.drop_cap,
  summary = excluded.summary, cover_media_id = excluded.cover_media_id, minutes = excluded.minutes,
  length_label = excluded.length_label, body = excluded.body, updated_at = excluded.updated_at;

-- name: MarkPublished :exec
UPDATE articles
SET slug = $2, status = 'published', published_at = coalesce(published_at, now()), updated_at = now()
WHERE id = $1;

-- name: SetStatus :execrows
UPDATE articles SET status = $2, updated_at = now() WHERE id = $1;
