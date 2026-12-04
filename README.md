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
applies the migrations and loads 16 sample products. Seeding only runs on an
empty catalog, so running it again changes nothing.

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

### List products

```sh
curl -s "localhost:8080/api/products?search=gula&filter=active&page=1&limit=20"
```

`search` matches SKU or name, case-insensitive; `%` and `_` are matched as
plain text. `filter` is `all` (default), `active`, `inactive` or `low_stock`.
`page` starts at 1, `limit` defaults to 20 and is capped at 100. Each product
carries `last_movement_at`, the time of its newest stock movement or `null`.

```json
{"data": [{"id": 3, "sku": "GLP-1KG", "name": "Gula Pasir 1 kg", "price": 17500, "stock": 0,
  "is_active": true, "created_at": "2026-12-04T14:45:14Z", "last_movement_at": null}],
 "page": 1, "limit": 20, "total": 1}
```

### Adjust stock

```sh
curl -s -X POST localhost:8080/api/products/7/stock \
  -H "Content-Type: application/json" \
  -d '{"type":"out","qty":9,"note":"Damaged"}'
```

Returns the updated product. Taking out more than is in stock is refused and
nothing is written:

```json
{"error": {"code": "INSUFFICIENT_STOCK", "message": "Not enough stock: only 6 available.", "available": 6}}
```

### Movement history

```sh
curl -s localhost:8080/api/products/4/movements
```

Newest first, as `{"data": [...]}`. `order_id` is set on movements written by
an order or its cancellation.

## Design decisions

- **Stock never goes negative, even under concurrent requests.** A stock-out
  is one conditional update, `UPDATE products SET stock = stock - $qty WHERE
  id = $id AND stock >= $qty`, so the check and the write cannot be separated
  by another request. When it updates nothing, the current stock is read only
  to report `available`. The movement row is written in the same transaction,
  and `CHECK (stock >= 0)` stays as a backstop.
- **Stock only changes through a movement.** Every change writes a
  `stock_movements` row in the same transaction, so the history always adds up
  to the current stock.
- **`last_movement_at` is derived, not stored.** The list joins the newest
  `stock_movements.created_at` per product, backed by an index on
  `(product_id, created_at DESC)`. One source of truth, and no second write to
  keep in step with every movement.
- **`filter` is an addition to the contract.** Filtering one page of a
  paginated list on the client would hide matches on other pages, so the
  server filters. Omitting it behaves exactly like the original contract.
- **Low stock means active and `stock <= 10`.** An inactive product is not
  sold, so it does not count as running low.
- **The count and the page are read in one snapshot** (a read-only,
  repeatable-read transaction), so `total` always agrees with the rows.
- **Failure is not empty.** On the products page a failed first load shows the
  server's message with Retry; an empty result shows a calm message instead.
  A failed refresh keeps the rows already on screen and says so.
