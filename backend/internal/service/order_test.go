package service

import (
	"context"
	"errors"
	"sync"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"

	"stockflow/internal/apperr"
	"stockflow/internal/testdb"
)

func countRows(t *testing.T, pool *pgxpool.Pool, table string) int {
	t.Helper()
	var count int
	if err := pool.QueryRow(context.Background(), "SELECT count(*) FROM "+table).Scan(&count); err != nil {
		t.Fatalf("count %s: %v", table, err)
	}
	return count
}

func TestOrderWithOneShortItemIsRejectedAndWritesNothing(t *testing.T) {
	pool := testdb.Open(t, "service")
	rice := createProduct(t, pool, "BRS-PRM-5KG", 78000, 10)
	eggs := createProduct(t, pool, "TLR-AYM-10", 28000, 1)

	_, err := CreateOrder(context.Background(), pool, CreateOrderInput{
		Customer: "Toko Sinar Jaya",
		Items:    []OrderItemInput{{SKU: "BRS-PRM-5KG", Qty: 2}, {SKU: "TLR-AYM-10", Qty: 5}},
	})

	var appErr *apperr.Error
	if !errors.As(err, &appErr) || appErr.Code != apperr.CodeInsufficientStock || appErr.SKU != "TLR-AYM-10" || *appErr.Available != 1 {
		t.Fatalf("err = %v, want INSUFFICIENT_STOCK for TLR-AYM-10 with 1 available", err)
	}
	riceStock, _ := stockAndMovements(t, pool, rice)
	eggStock, _ := stockAndMovements(t, pool, eggs)
	if riceStock != 10 || eggStock != 1 {
		t.Errorf("stock = %d and %d, want 10 and 1", riceStock, eggStock)
	}
	for _, table := range []string{"sales_orders", "sales_order_items", "stock_movements"} {
		if count := countRows(t, pool, table); count != 0 {
			t.Errorf("%s has %d rows, want 0", table, count)
		}
	}
}

func TestOrderTakesStockAndWritesItemsAndMovements(t *testing.T) {
	pool := testdb.Open(t, "service")
	rice := createProduct(t, pool, "BRS-PRM-5KG", 78000, 10)
	eggs := createProduct(t, pool, "TLR-AYM-10", 28000, 5)

	order, err := CreateOrder(context.Background(), pool, CreateOrderInput{
		Customer: "Toko Sinar Jaya",
		Items:    []OrderItemInput{{SKU: "TLR-AYM-10", Qty: 3}, {SKU: "BRS-PRM-5KG", Qty: 2}},
	})
	if err != nil {
		t.Fatalf("create order: %v", err)
	}

	if order.Total != 2*78000+3*28000 {
		t.Errorf("total = %d, want %d", order.Total, 2*78000+3*28000)
	}
	riceStock, riceMovements := stockAndMovements(t, pool, rice)
	eggStock, eggMovements := stockAndMovements(t, pool, eggs)
	if riceStock != 8 || eggStock != 2 || riceMovements != 1 || eggMovements != 1 {
		t.Errorf("stock = %d and %d, movements = %d and %d", riceStock, eggStock, riceMovements, eggMovements)
	}
	if count := countRows(t, pool, "sales_order_items"); count != 2 {
		t.Errorf("order items = %d, want 2", count)
	}
}

func TestConcurrentOrdersNeverOversell(t *testing.T) {
	pool := testdb.Open(t, "service")
	productID := createProduct(t, pool, "GLP-1KG", 17500, 10)

	var wg sync.WaitGroup
	for range 20 {
		wg.Go(func() {
			_, _ = CreateOrder(context.Background(), pool, CreateOrderInput{
				Customer: "Warung Bu Sari",
				Items:    []OrderItemInput{{SKU: "GLP-1KG", Qty: 1}},
			})
		})
	}
	wg.Wait()

	stock, movements := stockAndMovements(t, pool, productID)
	if orders := countRows(t, pool, "sales_orders"); orders != 10 || stock != 0 || movements != 10 {
		t.Errorf("orders = %d, stock = %d, movements = %d, want 10, 0 and 10", orders, stock, movements)
	}
}
