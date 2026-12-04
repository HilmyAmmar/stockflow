# StockFlow

A small inventory app for a warehouse supervisor: products, stock adjustments
and sales orders that consume stock. Go + PostgreSQL backend, React +
TypeScript frontend.

## Requirements

- Docker with Compose
- Go 1.26 (only to run the API outside Docker)
- Node 22+ and npm

## Run it

```sh
docker compose up -d
```

Starts PostgreSQL on `localhost:5432` and a one-shot `seed` container that
applies the migrations (and, from the first feature on, loads the sample data).

```sh
cd backend
go run ./cmd/api
```

The API listens on `http://localhost:8080` and applies migrations on start.
`DATABASE_URL` and `PORT` override the defaults in `.env.example`.

```sh
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` to `http://localhost:8080`,
so the browser only ever talks to one origin and the API needs no CORS setup.

## Tests

Backend tests run against the real PostgreSQL from compose. Each package gets
its own database (`stockflow_test_<package>`), created and migrated on first
use, so packages can run in parallel.

```sh
docker compose up -d db
cd backend && go test ./...
```

With the race detector (needs cgo; on Windows without gcc, use the container):

```sh
docker compose run --rm backend-test
```

Frontend:

```sh
cd frontend
npm test
npm run lint
npm run typecheck
```

## API

All errors share one envelope:

```json
{"error": {"code": "INSUFFICIENT_STOCK", "message": "...", "sku": "...", "available": 3}}
```

`code` is one of `VALIDATION_FAILED` (400, with a `fields` list),
`NOT_FOUND` (404), `SKU_ALREADY_EXISTS`, `INSUFFICIENT_STOCK`,
`PRODUCT_HAS_HISTORY`, `ORDER_ALREADY_CANCELLED` (409) and `INTERNAL` (500).

```sh
curl -s localhost:8080/api/health
```
