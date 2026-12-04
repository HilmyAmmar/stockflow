package migrations_test

import (
	"context"
	"errors"
	"testing"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"stockflow/internal/migrations"
	"stockflow/internal/testdb"
)

func tableExists(t *testing.T, pool *pgxpool.Pool, table string) bool {
	t.Helper()
	var exists bool
	if err := pool.QueryRow(context.Background(), "SELECT to_regclass($1) IS NOT NULL", "public."+table).Scan(&exists); err != nil {
		t.Fatalf("look up %s: %v", table, err)
	}
	return exists
}

func TestMigrationsRollBackAndReapplyCleanly(t *testing.T) {
	pool := testdb.Open(t, "migrations")
	ctx := context.Background()
	tables := []string{"products", "stock_movements", "sales_orders", "sales_order_items"}

	if err := migrations.DownToZero(ctx, pool); err != nil {
		t.Fatalf("down: %v", err)
	}
	for _, table := range tables {
		if tableExists(t, pool, table) {
			t.Errorf("%s still exists after rolling back", table)
		}
	}

	if err := migrations.Up(ctx, pool); err != nil {
		t.Fatalf("up: %v", err)
	}
	for _, table := range tables {
		if !tableExists(t, pool, table) {
			t.Errorf("%s missing after migrating up", table)
		}
	}
}

func TestTheSchemaRefusesNegativeStock(t *testing.T) {
	pool := testdb.Open(t, "migrations")
	ctx := context.Background()

	var productID int
	err := pool.QueryRow(ctx,
		"INSERT INTO products (sku, name, price, stock) VALUES ('BRS-PRM-5', 'Beras Premium 5kg', 78000, 2) RETURNING id",
	).Scan(&productID)
	if err != nil {
		t.Fatalf("insert product: %v", err)
	}

	_, err = pool.Exec(ctx, "UPDATE products SET stock = stock - 3 WHERE id = $1", productID)

	var pgErr *pgconn.PgError
	if !errors.As(err, &pgErr) || pgErr.Code != "23514" {
		t.Fatalf("err = %v, want a check violation", err)
	}
}
