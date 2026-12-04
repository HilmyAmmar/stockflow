package main

import (
	"context"
	"fmt"
	"log/slog"
	"os"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"stockflow/internal/config"
	"stockflow/internal/migrations"
	"stockflow/internal/repository"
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

	err = pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		for _, product := range seedProducts {
			if _, err := repository.InsertProduct(ctx, tx, product); err != nil {
				return fmt.Errorf("insert product %s: %w", product.SKU, err)
			}
		}
		return nil
	})
	return err == nil, err
}
