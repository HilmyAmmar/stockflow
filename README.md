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

### Summary

```sh
curl -s localhost:8080/api/products/summary
```

```json
{"total_products": 16, "active_products": 14, "total_stock_value": 12200100, "low_stock_count": 3}
```

`total_products` counts every product. The other three cover active products
only.

### Create, edit and delete a product

```sh
curl -s -X POST localhost:8080/api/products   -H "Content-Type: application/json"   -d '{"sku":"KPI-ABC-200","name":"Kopi Bubuk 200 g","price":24500}'

curl -s -X PUT localhost:8080/api/products/17   -H "Content-Type: application/json"   -d '{"name":"Kopi Bubuk 200 g","price":26000,"is_active":false}'

curl -s -X DELETE localhost:8080/api/products/17
```

Create answers `201` with the product, which starts at stock 0; `is_active`
defaults to `true`. `sku` may hold letters, digits and hyphens, up to 40
characters, and a taken one answers `409 SKU_ALREADY_EXISTS`. `PUT` needs all
of `name`, `price` and `is_active`; `sku` and `stock` are rejected as unknown
fields. Delete answers `204`, or `409 PRODUCT_HAS_HISTORY` once the product
has any stock movement or order item.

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

### Create an order

```sh
curl -s -X POST localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{"customer":"Toko Maju","items":[{"sku":"GLP-1KG","qty":3},{"sku":"KCP-MNS-600","qty":2}]}'
```

`201` with the order, its items at the current product price and the total
computed by the server. Every problem with the request comes back at once:

```json
{"error": {"code": "VALIDATION_FAILED", "message": "The order has some problems.", "fields": [
  {"field": "customer", "message": "is required"},
  {"field": "items[0].sku", "message": "is not a known SKU"},
  {"field": "items[2].sku", "message": "appears more than once in this order"}]}}
```

If any item is short, nothing is written and the response names it:

```json
{"error": {"code": "INSUFFICIENT_STOCK", "message": "Not enough stock: only 6 available.", "sku": "KCP-MNS-600", "available": 6}}
```

### Order detail and cancel

```sh
curl -s localhost:8080/api/orders/3
curl -s -X POST localhost:8080/api/orders/3/cancel
```

Cancelling puts every item's stock back and returns the cancelled order. A
second cancel answers `409 ORDER_ALREADY_CANCELLED`.

## Design decisions

- **Stock never goes negative, even under concurrent requests.** A stock-out
  is one conditional update, `UPDATE products SET stock = stock - $qty WHERE
  id = $id AND stock >= $qty`, so the check and the write cannot be separated
  by another request. When it updates nothing, the current stock is read only
  to report `available`. The movement row is written in the same transaction,
  and `CHECK (stock >= 0)` stays as a backstop.
- **An order is all or nothing.** The request is validated in full before
  anything is written. Then, in one transaction, every item gets the same
  guarded decrement, followed by the order, its items and one `out` movement
  per item. The first short item rolls the whole transaction back.
- **Items are taken in SKU order.** Two orders touching the same products lock
  their rows in the same order, so they wait for each other instead of
  deadlocking.
- **Prices come from the database.** `unit_price` is read from the row the
  decrement just locked, and the total is summed on the server as a `BIGINT`
  (the column was widened from `INTEGER`, which a large order could overflow).
  A price field in the request is rejected as an unknown field.
- **Cancel is one conditional update** on `status = 'CREATED'`, so two
  cancels at once restore stock only once; the loser gets `409`.
- **Ordering an inactive product is refused** with a validation error.
  Adjusting its stock by hand is still allowed.
- **Stock only changes through a movement.** Every change writes a
  `stock_movements` row in the same transaction, so the history always adds up
  to the current stock. A new product starts at 0, and create and edit never
  touch stock.
- **`last_movement_at` is derived, not stored.** The list joins the newest
  `stock_movements.created_at` per product, backed by an index on
  `(product_id, created_at DESC)`. One source of truth, and no second write to
  keep in step with every movement.
- **`filter` is an addition to the contract.** Filtering one page of a
  paginated list on the client would hide matches on other pages, so the
  server filters. Omitting it behaves exactly like the original contract.
- **A product's SKU never changes, and a product with history is never
  deleted.** Order items point at the SKU, and movements explain the current
  stock, so editing one or deleting the other would rewrite the past. The
  history check runs inside the delete transaction, and the foreign keys map
  to the same `409` if a movement lands in between. Deactivating is the way to
  retire a product.
- **The summary is computed by the database** in one query. Stock value is
  `sum(price * stock)` as a `BIGINT` over active products; an inactive
  product is not for sale, so its stock is not counted as value or as low.
- **Low stock means active and `stock <= 10`.** An inactive product is not
  sold, so it does not count as running low.
- **The count and the page are read in one snapshot** (a read-only,
  repeatable-read transaction), so `total` always agrees with the rows.
- **Failure is not empty.** On the products page a failed first load shows the
  server's message with Retry; an empty result shows a calm message instead.
  A failed refresh keeps the rows already on screen and says so.
