package testdb

import (
	"context"
	"os"
	"strings"
	"sync"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"stockflow/internal/migrations"
)

const defaultServerURL = "postgres://stockflow:stockflow@localhost:5432/postgres?sslmode=disable"

var (
	preparedMu sync.Mutex
	prepared   = map[string]bool{}
)

func Open(t *testing.T, name string) *pgxpool.Pool {
	t.Helper()
	ctx := context.Background()

	serverURL := os.Getenv("TEST_DATABASE_URL")
	if serverURL == "" {
		serverURL = defaultServerURL
	}
	config, err := pgxpool.ParseConfig(serverURL)
	if err != nil {
		t.Fatalf("parse TEST_DATABASE_URL: %v", err)
	}

	database := "stockflow_test_" + name
	prepare(t, ctx, config, database)

	config.ConnConfig.Database = database
	pool, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		t.Fatalf("open test database %s: %v", database, err)
	}
	t.Cleanup(pool.Close)

	truncateAll(t, ctx, pool)
	return pool
}

func prepare(t *testing.T, ctx context.Context, serverConfig *pgxpool.Config, database string) {
	t.Helper()
	preparedMu.Lock()
	defer preparedMu.Unlock()
	if prepared[database] {
		return
	}

	server, err := pgx.ConnectConfig(ctx, serverConfig.ConnConfig)
	if err != nil {
		t.Fatalf("connect to the test database server (is `docker compose up -d db` running?): %v", err)
	}
	defer server.Close(ctx)

	var exists bool
	if err := server.QueryRow(ctx, "SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = $1)", database).Scan(&exists); err != nil {
		t.Fatalf("look up test database %s: %v", database, err)
	}
	if !exists {
		if _, err := server.Exec(ctx, "CREATE DATABASE "+pgx.Identifier{database}.Sanitize()); err != nil {
			t.Fatalf("create test database %s: %v", database, err)
		}
	}

	databaseConfig := serverConfig.Copy()
	databaseConfig.ConnConfig.Database = database
	pool, err := pgxpool.NewWithConfig(ctx, databaseConfig)
	if err != nil {
		t.Fatalf("open test database %s: %v", database, err)
	}
	defer pool.Close()
	if err := migrations.Up(ctx, pool); err != nil {
		t.Fatalf("migrate test database %s: %v", database, err)
	}
	prepared[database] = true
}

func truncateAll(t *testing.T, ctx context.Context, pool *pgxpool.Pool) {
	t.Helper()
	rows, err := pool.Query(ctx, `
		SELECT tablename FROM pg_tables
		WHERE schemaname = 'public' AND tablename NOT LIKE 'goose%'`)
	if err != nil {
		t.Fatalf("list tables: %v", err)
	}
	tables, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (string, error) {
		var name string
		err := row.Scan(&name)
		return pgx.Identifier{name}.Sanitize(), err
	})
	if err != nil {
		t.Fatalf("list tables: %v", err)
	}
	if len(tables) == 0 {
		return
	}
	if _, err := pool.Exec(ctx, "TRUNCATE "+strings.Join(tables, ", ")+" RESTART IDENTITY CASCADE"); err != nil {
		t.Fatalf("truncate tables: %v", err)
	}
}
