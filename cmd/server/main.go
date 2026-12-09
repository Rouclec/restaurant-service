package main

import (
	"context"
	"fmt"
	"io/fs"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/grpc-ecosystem/grpc-gateway/v2/runtime"
	"github.com/jackc/pgx/v5/pgxpool"

	restaurantv1 "github.com/Rouclec/restaurant-service/gen/restaurant/v1"
	"github.com/Rouclec/restaurant-service/internal/dbstore"
	"github.com/Rouclec/restaurant-service/internal/servicecall"
	"github.com/Rouclec/restaurant-service/internal/sse"
	"github.com/Rouclec/restaurant-service/webui"
)

func main() {
	ctx := context.Background()

	dbURL := env("DATABASE_URL", "postgres://restaurant:restaurant@localhost:5433/restaurant?sslmode=disable")
	port := env("PORT", "8080")

	pool, err := pgxpool.New(ctx, dbURL)
	if err != nil {
		log.Fatalf("connect db: %v", err)
	}
	defer pool.Close()
	if err := pool.Ping(ctx); err != nil {
		log.Fatalf("ping db: %v", err)
	}

	broker := sse.NewBroker()
	svc := servicecall.New(dbstore.New(pool), broker)

	gwMux := runtime.NewServeMux()
	if err := restaurantv1.RegisterServiceCallServiceHandlerServer(ctx, gwMux, svc); err != nil {
		log.Fatalf("register gateway: %v", err)
	}

	staticFS, err := fs.Sub(webui.Dist, "dist")
	if err != nil {
		log.Fatalf("static fs: %v", err)
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})
	mux.HandleFunc("/v1/events", sseHandler(broker)) // SSE (more specific than /v1/)
	mux.Handle("/v1/", gwMux)                        // REST API via grpc-gateway
	mux.Handle("/", spaHandler(staticFS))            // the embedded client

	addr := ":" + port
	log.Printf("venue runtime listening on %s (API + UI)", addr)
	if err := http.ListenAndServe(addr, cors(mux)); err != nil {
		log.Fatal(err)
	}
}

// spaHandler serves the embedded client, falling back to index.html so
// client-side routes resolve.
func spaHandler(staticFS fs.FS) http.Handler {
	fileServer := http.FileServer(http.FS(staticFS))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		p := strings.TrimPrefix(r.URL.Path, "/")
		if p == "" {
			p = "index.html"
		}
		if _, err := fs.Stat(staticFS, p); err != nil {
			b, rerr := fs.ReadFile(staticFS, "index.html")
			if rerr != nil {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			_, _ = w.Write(b)
			return
		}
		fileServer.ServeHTTP(w, r)
	})
}

// sseHandler streams a venue's live call events to a connected screen.
func sseHandler(broker *sse.Broker) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		venueID := r.URL.Query().Get("venue")
		if venueID == "" {
			http.Error(w, "venue query param required", http.StatusBadRequest)
			return
		}
		flusher, ok := w.(http.Flusher)
		if !ok {
			http.Error(w, "streaming unsupported", http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("Connection", "keep-alive")

		ch, unsubscribe := broker.Subscribe(venueID)
		defer unsubscribe()

		fmt.Fprint(w, ": connected\n\n")
		flusher.Flush()

		keepalive := time.NewTicker(25 * time.Second)
		defer keepalive.Stop()

		for {
			select {
			case <-r.Context().Done():
				return
			case <-keepalive.C:
				fmt.Fprint(w, ": ping\n\n")
				flusher.Flush()
			case payload, ok := <-ch:
				if !ok {
					return
				}
				fmt.Fprintf(w, "data: %s\n\n", payload)
				flusher.Flush()
			}
		}
	}
}

func cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func env(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}
