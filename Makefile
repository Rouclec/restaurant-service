DATABASE_URL ?= postgres://restaurant:restaurant@localhost:5433/restaurant?sslmode=disable

.PHONY: generate db-up db-down migrate-up migrate-down run tidy client build e2e

generate:
	buf dep update
	buf generate
	sqlc generate

db-up:
	docker compose up -d db

db-down:
	docker compose down

migrate-up:
	migrate -path db/migrations -database "$(DATABASE_URL)" up

migrate-down:
	migrate -path db/migrations -database "$(DATABASE_URL)" down 1

tidy:
	go mod tidy

client:
	cd client && npm install && npm run build

build: client
	go build -o bin/server ./cmd/server

run:
	go run ./cmd/server

e2e: db-up
	@until docker compose exec -T db pg_isready -U restaurant >/dev/null 2>&1; do sleep 1; done
	$(MAKE) migrate-up
	$(MAKE) client
	cd e2e && npm install && npx playwright install chromium && npx playwright test
