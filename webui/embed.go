// Package webui embeds the built client (client/ → Vite build → dist) so the
// venue server ships as a single self-contained binary: one process serves
// both the API and the UI, which is exactly what runs on the venue's box.
package webui

import "embed"

//go:embed all:dist
var Dist embed.FS
