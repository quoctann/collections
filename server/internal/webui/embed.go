package webui

import (
	"embed"
	"io/fs"
)

// The web build is copied into dist before the server is built. Only .gitkeep is committed.
//
//go:embed all:dist
var embedded embed.FS

// Dist returns the web build inside this binary.
func Dist() fs.FS {
	dist, err := fs.Sub(embedded, "dist")
	if err != nil {
		panic(err) // the directory name above is wrong
	}

	return dist
}
