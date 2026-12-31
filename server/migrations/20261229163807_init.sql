-- +goose Up
-- create "articles" table
CREATE TABLE "articles" ("id" uuid NOT NULL, "slug" text NULL, "status" text NOT NULL, "published_at" timestamptz NULL, "created_at" timestamptz NOT NULL DEFAULT now(), "updated_at" timestamptz NOT NULL DEFAULT now(), PRIMARY KEY ("id"), CONSTRAINT "articles_slug_key" UNIQUE ("slug"), CONSTRAINT "articles_published_check" CHECK ((status = 'draft'::text) OR ((slug IS NOT NULL) AND (published_at IS NOT NULL))), CONSTRAINT "articles_status_check" CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'hidden'::text])));
-- create index "articles_shelf_idx" to table: "articles"
CREATE INDEX "articles_shelf_idx" ON "articles" ("published_at" DESC) WHERE (status = 'published'::text);
-- create "media" table
CREATE TABLE "media" ("id" text NOT NULL, "storage_key" text NOT NULL, "kind" text NOT NULL, "mime_type" text NOT NULL, "size" bigint NOT NULL, "width" integer NOT NULL, "height" integer NOT NULL, "status" text NOT NULL, "created_at" timestamptz NOT NULL DEFAULT now(), PRIMARY KEY ("id"), CONSTRAINT "media_storage_key_key" UNIQUE ("storage_key"), CONSTRAINT "media_kind_check" CHECK (kind = ANY (ARRAY['image'::text, 'video'::text])), CONSTRAINT "media_status_check" CHECK (status = ANY (ARRAY['processing'::text, 'ready'::text, 'failed'::text])));
-- create "article_contents" table
CREATE TABLE "article_contents" ("article_id" uuid NOT NULL, "kind" text NOT NULL, "title" text NOT NULL, "genre" text NOT NULL, "featured" boolean NOT NULL, "drop_cap" boolean NULL, "summary" text NOT NULL, "cover_media_id" text NULL, "minutes" integer NOT NULL, "length_label" text NULL, "body" jsonb NOT NULL, "updated_at" timestamptz NOT NULL, PRIMARY KEY ("article_id", "kind"), CONSTRAINT "article_contents_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles" ("id") ON UPDATE NO ACTION ON DELETE CASCADE, CONSTRAINT "article_contents_cover_media_id_fkey" FOREIGN KEY ("cover_media_id") REFERENCES "media" ("id") ON UPDATE NO ACTION ON DELETE NO ACTION, CONSTRAINT "article_contents_kind_check" CHECK (kind = ANY (ARRAY['draft'::text, 'published'::text])));
-- create index "article_contents_cover_media_id_idx" to table: "article_contents"
CREATE INDEX "article_contents_cover_media_id_idx" ON "article_contents" ("cover_media_id");
-- create "article_slugs" table
CREATE TABLE "article_slugs" ("slug" text NOT NULL, "article_id" uuid NOT NULL, PRIMARY KEY ("slug"), CONSTRAINT "article_slugs_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles" ("id") ON UPDATE NO ACTION ON DELETE CASCADE);
-- create index "article_slugs_article_id_idx" to table: "article_slugs"
CREATE INDEX "article_slugs_article_id_idx" ON "article_slugs" ("article_id");
-- create "users" table
CREATE TABLE "users" ("id" uuid NOT NULL, "username" text NOT NULL, "password_hash" text NOT NULL, "created_at" timestamptz NOT NULL DEFAULT now(), "updated_at" timestamptz NOT NULL DEFAULT now(), PRIMARY KEY ("id"), CONSTRAINT "users_username_key" UNIQUE ("username"));
-- create "sessions" table
CREATE TABLE "sessions" ("token_hash" bytea NOT NULL, "user_id" uuid NOT NULL, "expires_at" timestamptz NOT NULL, "created_at" timestamptz NOT NULL DEFAULT now(), PRIMARY KEY ("token_hash"), CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON UPDATE NO ACTION ON DELETE CASCADE);
-- create index "sessions_expires_at_idx" to table: "sessions"
CREATE INDEX "sessions_expires_at_idx" ON "sessions" ("expires_at");
-- create index "sessions_user_id_idx" to table: "sessions"
CREATE INDEX "sessions_user_id_idx" ON "sessions" ("user_id");

-- +goose Down
-- reverse: create index "sessions_user_id_idx" to table: "sessions"
DROP INDEX "sessions_user_id_idx";
-- reverse: create index "sessions_expires_at_idx" to table: "sessions"
DROP INDEX "sessions_expires_at_idx";
-- reverse: create "sessions" table
DROP TABLE "sessions";
-- reverse: create "users" table
DROP TABLE "users";
-- reverse: create index "article_slugs_article_id_idx" to table: "article_slugs"
DROP INDEX "article_slugs_article_id_idx";
-- reverse: create "article_slugs" table
DROP TABLE "article_slugs";
-- reverse: create index "article_contents_cover_media_id_idx" to table: "article_contents"
DROP INDEX "article_contents_cover_media_id_idx";
-- reverse: create "article_contents" table
DROP TABLE "article_contents";
-- reverse: create "media" table
DROP TABLE "media";
-- reverse: create index "articles_shelf_idx" to table: "articles"
DROP INDEX "articles_shelf_idx";
-- reverse: create "articles" table
DROP TABLE "articles";
