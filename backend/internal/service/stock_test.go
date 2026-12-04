package service

import (
	"context"
	"errors"
	"sync"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"

	"stockflow/internal/apperr"
	"stockflow/internal/domain"
	"stockflow/internal/testdb"
)

func createProduct(t *testing.T, pool *pgxpool.Pool, sku string, price, stock int) int {
	t.Helper()
	var id int
	err := pool.QueryRow(context.Background(),
		"INSERT INTO products (sku, name, price, stock) VALUES ($1, $1, $2, $3) RETURNING id",
		sku, price, stock,
	).Scan(&id)
	if err != nil {
		t.Fatalf("insert product: %v", err)
	}
	return id
}

func stockAndMovements(t *testing.T, pool *pgxpool.Pool, productID int) (int, int) {
	t.Helper()
	var stock, movements int
	err := pool.QueryRow(context.Background(), `
		SELECT p.stock, (SELECT count(*) FROM stock_movements WHERE product_id = p.id)
		FROM products p WHERE p.id = $1`,
		productID,
	).Scan(&stock, &movements)
	if err != nil {
		t.Fatalf("read stock: %v", err)
	}
	return stock, movements
}

func TestStockOutBeyondAvailableIsRejectedAndWritesNothing(t *testing.T) {
	pool := testdb.Open(t, "service")
	productID := createProduct(t, pool, "GLP-1KG", 17500, 5)

	_, err := AdjustStock(context.Background(), pool, productID, AdjustStockInput{Type: domain.MovementOut, Qty: 6})

	var appErr *apperr.Error
	if !errors.As(err, &appErr) || appErr.Code != apperr.CodeInsufficientStock || *appErr.Available != 5 {
		t.Fatalf("err = %v, want INSUFFICIENT_STOCK with 5 available", err)
	}
	stock, movements := stockAndMovements(t, pool, productID)
	if stock != 5 || movements != 0 {
		t.Errorf("stock = %d, movements = %d, want 5 and 0", stock, movements)
	}
}

func TestStockInWritesAMovementAndUpdatesStock(t *testing.T) {
	pool := testdb.Open(t, "service")
	productID := createProduct(t, pool, "GLP-1KG", 17500, 5)

	product, err := AdjustStock(context.Background(), pool, productID, AdjustStockInput{Type: domain.MovementIn, Qty: 20, Note: "Supplier delivery"})
	if err != nil {
		t.Fatalf("adjust stock: %v", err)
	}

	stock, movements := stockAndMovements(t, pool, productID)
	if product.Stock != 25 || stock != 25 || movements != 1 {
		t.Errorf("returned stock = %d, stored stock = %d, movements = %d, want 25, 25 and 1", product.Stock, stock, movements)
	}
}

func TestConcurrentStockOutsNeverOversell(t *testing.T) {
	pool := testdb.Open(t, "service")
	productID := createProduct(t, pool, "GLP-1KG", 17500, 10)

	var wg sync.WaitGroup
	var mu sync.Mutex
	succeeded := 0
	for range 20 {
		wg.Go(func() {
			_, err := AdjustStock(context.Background(), pool, productID, AdjustStockInput{Type: domain.MovementOut, Qty: 1})
			if err == nil {
				mu.Lock()
				succeeded++
				mu.Unlock()
			}
		})
	}
	wg.Wait()

	stock, movements := stockAndMovements(t, pool, productID)
	if succeeded != 10 || stock != 0 || movements != 10 {
		t.Errorf("succeeded = %d, stock = %d, movements = %d, want 10, 0 and 10", succeeded, stock, movements)
	}
}
