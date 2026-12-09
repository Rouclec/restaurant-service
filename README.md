# Restaurant Service

An **offline-first** restaurant ordering & service platform. The thing that makes
it different from every cloud POS: **it keeps running when the internet goes
down.** Each venue runs a small server on its own LAN, so waiters, the kitchen
and guests keep working through an outage; the cloud is only for cross-venue
reporting and syncs opportunistically when a connection is available.

> Status: early. The **waiter-call** slice is built and running end to end —
> the walking skeleton that proves the architecture before it scales across
> ordering, the kitchen pass, and multi-venue sync.

## What works today

A guest raises a service call → it appears on the waiter screen **live** → a
waiter accepts it → **exactly one waiter wins** a contested call, and everyone
else sees it flip to *claimed* instantly.

- **Live updates** over Server-Sent Events (per-venue fan-out, no polling).
- **Exactly-one-winner accept** — an atomic `UPDATE ... WHERE status = 'waiting'`
  in Postgres, so concurrent accepts race on the row and only one succeeds. No
  application-level locking.
- Served as a **single self-contained Go binary**: it embeds the built client,
  so one process serves the API *and* the UI — exactly what runs on the venue's
  box.

## Architecture

```
          [ Internet ]  ──  only for cloud sync / reporting
               │
          [ ROUTER ]  ── the venue's existing Wi-Fi
      ┌────────┼─────────┬──────────────┐
  waiter     kitchen   guest        VENUE SERVER  (this binary + Postgres)
  phone       tablet   phone        → owns calls, orders, the source of truth
```

- **Venue runtime** (this repo): Go modular monolith + Postgres, on the LAN.
  Works with zero internet.
- **Cloud runtime** (later): onboarding, multi-venue reporting, and an outbox
  that syncs venue events upstream — deduped and ordered, never moving state
  backward.

## Tech

| Layer      | Choice |
| ---------- | ------ |
| API        | Go · Protobuf · gRPC-gateway (HTTP/JSON) · SSE |
| Data       | PostgreSQL · pgx · sqlc · golang-migrate |
| Client     | Vite · React · TypeScript · TanStack Query · Tailwind |
| Packaging  | single Go binary (embedded client) · Docker Compose for Postgres |

The client is a static SPA (no Node at runtime) embedded into the Go binary — a
natural PWA for the venue LAN, and one artifact to deploy.

## Run it locally

```bash
docker compose up -d db                       # Postgres
make migrate-up                               # schema
make client                                   # build the client into webui/dist
make run                                      # single binary → http://localhost:8080
```

Open http://localhost:8080. Tap **＋** to simulate a table call; it appears on the
waiter screen live. Open the page in two tabs and race the **Accept** buttons —
exactly one wins.

Regenerate protobuf/SQL code after changing `proto/` or `db/`:

```bash
make generate   # buf generate + sqlc generate
```

## Layout

```
proto/              protobuf contracts (service-call API)
db/                 migrations + sqlc queries
internal/
  servicecall/      the waiter-call service (atomic accept, event publish)
  sse/              in-process pub/sub → SSE
  dbstore/          sqlc-generated data layer
gen/                generated protobuf + gateway code
cmd/server/         the venue runtime (API + embedded UI)
client/             Vite + React client (design system, waiter screen)
webui/              embeds the built client (client → webui/dist)
```

## Design

A touch-first, iOS-18-inspired interface — frosted bars, grouped lists,
large titles — with its own identity: **Fraunces** display, **Inter** UI,
**JetBrains Mono** for data, on a warm terracotta-and-cream palette. Living
style references in `client/` history and the `web/` design workspace.
