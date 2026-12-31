// Package migrations embeds the goose files that Atlas generates from schema.sql.
package migrations

import "embed"

//go:embed *.sql
var Files embed.FS
