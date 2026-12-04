package main

import (
	"context"
	"fmt"
	"log/slog"
	"os"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"stockflow/internal/config"
	"stockflow/internal/domain"
	"stockflow/internal/migrations"
	"stockflow/internal/repository"
	"stockflow/internal/service"
)

func main() {
	if err := run(); err != nil {
		slog.Error("seed failed", "error", err)
		os.Exit(1)
	}
}

func run() error {
	ctx := context.Background()
	cfg := config.Load()
	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		return fmt.Errorf("open database pool: %w", err)
	}
	defer pool.Close()

	if err := migrations.Up(ctx, pool); err != nil {
		return err
	}
	slog.Info("migrations applied")

	seeded, err := seed(ctx, pool)
	if err != nil {
		return err
	}
	if !seeded {
		slog.Info("products already present, seed skipped")
		return nil
	}
	slog.Info("seed data loaded", "products", len(seedProducts))
	return nil
}

func seed(ctx context.Context, pool *pgxpool.Pool) (bool, error) {
	exists, err := repository.AnyProductExists(ctx, pool)
	if err != nil {
		return false, fmt.Errorf("check existing products: %w", err)
	}
	if exists {
		return false, nil
	}

	productIDs := make(map[string]int, len(seedProducts))
	err = pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		for _, seed := range seedProducts {
			product, err := repository.InsertProduct(ctx, tx, seed.InsertProductParams)
			if err != nil {
				return fmt.Errorf("insert product %s: %w", seed.SKU, err)
			}
			productIDs[seed.SKU] = product.ID
		}
		return nil
	})
	if err != nil {
		return false, err
	}

	for _, seed := range seedProducts {
		if seed.initialStock == 0 {
			continue
		}
		input := service.AdjustStockInput{Type: domain.MovementIn, Qty: seed.initialStock, Note: "Initial stock"}
		if _, err := service.AdjustStock(ctx, pool, productIDs[seed.SKU], input); err != nil {
			return false, fmt.Errorf("add initial stock for %s: %w", seed.SKU, err)
		}
	}
	for _, out := range seedStockOuts {
		input := service.AdjustStockInput{Type: domain.MovementOut, Qty: out.qty, Note: out.note}
		if _, err := service.AdjustStock(ctx, pool, productIDs[out.sku], input); err != nil {
			return false, fmt.Errorf("take stock out of %s: %w", out.sku, err)
		}
	}
	for _, order := range seedOrders {
		if _, err := service.CreateOrder(ctx, pool, order); err != nil {
			return false, fmt.Errorf("create order for %s: %w", order.Customer, err)
		}
	}
	return true, nil
}
