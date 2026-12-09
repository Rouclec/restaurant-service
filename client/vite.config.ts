import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// The client talks to the Go venue server with origin-relative URLs, so the
// same build works in dev (proxied below) and in prod (served by the Go binary).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Build into the Go `webui` package so the server can embed it.
  build: { outDir: '../webui/dist', emptyOutDir: true },
  server: {
    proxy: {
      '/v1': { target: 'http://localhost:8080', changeOrigin: true },
      '/healthz': { target: 'http://localhost:8080', changeOrigin: true },
    },
  },
})
