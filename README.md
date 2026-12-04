# StockFlow

A small inventory app for a warehouse supervisor: products, stock adjustments
and sales orders that consume stock. Go + PostgreSQL backend, React +
TypeScript frontend.

## Requirements

- Docker with Compose
- Go 1.26
- Node 22+ and npm

## Run it

1. Start PostgreSQL. A one-shot `seed` container applies the migrations and
   loads 16 sample products, their stock movements and two orders. It only
   seeds an empty catalog, so running it again changes nothing.

   ```sh
   docker compose up -d
   ```

2. Start the API on `http://localhost:8080`. `DATABASE_URL` and `PORT`
   override the defaults in `.env.example`.

   ```sh
   cd backend
   go run ./cmd/api
   ```

3. Start the frontend and open `http://localhost:5173`. Vite proxies `/api` to
   the API, so no CORS setup is needed.

   ```sh
   cd frontend
   npm install
   npm run dev
   ```

`docker compose down -v` throws the data away.

## Tests

Backend tests run against the PostgreSQL from compose, one database per
package.

```sh
docker compose up -d db
cd backend && go test ./...
```

The race detector needs cgo. Without gcc (e.g. on Windows), run the tests in a
Go container:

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

Errors share one envelope:

```json
{"error": {"code": "INSUFFICIENT_STOCK", "message": "Not enough stock: only 6 available.", "sku": "KCP-MNS-600", "available": 6}}
```

`code` is `VALIDATION_FAILED` (400, with a `fields` list of every problem),
`NOT_FOUND` (404), `SKU_ALREADY_EXISTS`, `INSUFFICIENT_STOCK`,
`PRODUCT_HAS_HISTORY`, `ORDER_ALREADY_CANCELLED` (409) or `INTERNAL` (500).

The ids below match a freshly seeded database.

```sh
curl -s localhost:8080/api/health

curl -s "localhost:8080/api/products?search=gula&filter=active&page=1&limit=20"

curl -s localhost:8080/api/products/summary
```

`filter` is `all` (default), `active`, `inactive` or `low_stock`. `limit`
defaults to 20, max 100. The summary returns `total_products`,
`active_products`, `total_stock_value` and `low_stock_count`.

```sh
curl -s -X POST localhost:8080/api/products \
  -H "Content-Type: application/json" \
  -d '{"sku":"KOP-SST-200","name":"Kopi Susu Sachet isi 10","price":14500}'

curl -s -X PUT localhost:8080/api/products/17 \
  -H "Content-Type: application/json" \
  -d '{"name":"Kopi Susu Sachet isi 10","price":15000,"is_active":false}'

curl -s -X DELETE localhost:8080/api/products/17
```

Create answers `201`, and a taken SKU `409 SKU_ALREADY_EXISTS`. `PUT` takes
`name`, `price` and `is_active` only. Delete answers `204`, or
`409 PRODUCT_HAS_HISTORY` when the product has movements or order items (try
`/api/products/1`).

```sh
curl -s -X POST localhost:8080/api/products/7/stock \
  -H "Content-Type: application/json" \
  -d '{"type":"out","qty":9,"note":"Damaged"}'

curl -s localhost:8080/api/products/7/movements
```

Product 7 has 6 in stock, so this stock-out answers `409 INSUFFICIENT_STOCK`
with `"available": 6` and writes nothing. Movements are listed newest first.

```sh
curl -s -X POST localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{"customer":"Toko Maju","items":[{"sku":"GLP-1KG","qty":3},{"sku":"KCP-MNS-600","qty":2}]}'

curl -s localhost:8080/api/orders/3

curl -s -X POST localhost:8080/api/orders/3/cancel
```

Create answers `201` with the items at the current price and the total. A
short item answers `409 INSUFFICIENT_STOCK` naming the `sku`, and nothing is
written. Invalid input lists every problem:

```json
{"error": {"code": "VALIDATION_FAILED", "message": "The order has some problems.", "fields": [
  {"field": "customer", "message": "is required"},
  {"field": "items[0].sku", "message": "is not a known SKU"}]}}
```

Cancel puts the stock back. A second cancel answers
`409 ORDER_ALREADY_CANCELLED`, and an unknown order `404`.

## Design decisions

- **Stock never goes negative, even under concurrency.** A stock-out is one
  conditional update, `UPDATE products SET stock = stock - $qty WHERE id = $id
  AND stock >= $qty`, so no other request can slip between the check and the
  write. `CHECK (stock >= 0)` stays as a backstop.
- **Orders are all or nothing.** The whole request is validated first, then
  one transaction takes every item with the same guarded update and writes the
  order, its items and the movements. Items are taken in SKU order so two
  orders lock rows in the same order and cannot deadlock. Prices and the total
  come from the database, never from the client.
- **Cancel is a conditional update** on `status = 'CREATED'`, so two cancels
  at once restore stock only once.
- **Stock only changes through a movement**, written in the same transaction.
  New products start at 0; create and edit never touch stock.
- **`last_movement_at` is derived**, the newest movement per product, not a
  stored column that every movement would have to keep in step.
- **SKU is immutable and history is never deleted.** Order items refer to the
  SKU, so a product with movements or orders can only be made inactive.
- **Inactive products** cannot be ordered, but their stock can still be
  adjusted. **Low stock** means active and `stock <= 10`. The summary counts
  all products in `total_products`, and only active ones in the other three.
- **API additions:** `filter` on the product list (filtering one page on the
  client would miss the other pages) and `GET /api/products/summary` (the
  cards cannot be computed from one page either). There is no order list; an
  order is reached after creating it and from the product's movement history.
- **Schema changes:** `stock_movements.order_id` links a movement to its
  order, `sales_orders.total` is `BIGINT` because `INTEGER` overflows on a
  large order, and indexes back the movement history and order detail.

## What I would improve

- An `Idempotency-Key` on `POST /api/orders`, so a retried request cannot
  create a second order.
- Run the API and frontend in compose too, for a single command.
- Tests for the HTTP layer and the product endpoints, which I only checked by
  hand.
- An order list, and an audit of who changed stock.

## Time spent

About 6 hours in total:

- Reading the brief and understanding the requirements and the task: 3 hours
- Implementation: 3 hours
