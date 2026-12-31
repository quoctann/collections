-- Schema mong muốn, đầu vào của Atlas. Sửa ở đây rồi chạy `make migration name=...`.

CREATE TABLE users (
  id uuid PRIMARY KEY,
  username text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash bytea PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);
CREATE INDEX sessions_expires_at_idx ON sessions (expires_at);

CREATE TABLE media (
  id text PRIMARY KEY,
  storage_key text NOT NULL UNIQUE,
  kind text NOT NULL CONSTRAINT media_kind_check CHECK (kind IN ('image', 'video')),
  mime_type text NOT NULL,
  size bigint NOT NULL,
  width integer NOT NULL,
  height integer NOT NULL,
  status text NOT NULL CONSTRAINT media_status_check CHECK (status IN ('processing', 'ready', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE articles (
  id uuid PRIMARY KEY,
  slug text UNIQUE,
  status text NOT NULL CONSTRAINT articles_status_check CHECK (status IN ('draft', 'published', 'hidden')),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT articles_published_check CHECK (status = 'draft' OR (slug IS NOT NULL AND published_at IS NOT NULL))
);
CREATE INDEX articles_shelf_idx ON articles (published_at DESC) WHERE status = 'published';

CREATE TABLE article_contents (
  article_id uuid NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  kind text NOT NULL CONSTRAINT article_contents_kind_check CHECK (kind IN ('draft', 'published')),
  title text NOT NULL,
  genre text NOT NULL,
  featured boolean NOT NULL,
  drop_cap boolean,
  summary text NOT NULL,
  cover_media_id text REFERENCES media (id),
  minutes integer NOT NULL,
  length_label text,
  body jsonb NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (article_id, kind)
);
CREATE INDEX article_contents_cover_media_id_idx ON article_contents (cover_media_id);

-- Mọi slug từng dùng, gồm slug hiện tại: slug cũ chuyển hướng và không cấp cho bài khác.
CREATE TABLE article_slugs (
  slug text PRIMARY KEY,
  article_id uuid NOT NULL REFERENCES articles (id) ON DELETE CASCADE
);
CREATE INDEX article_slugs_article_id_idx ON article_slugs (article_id);
