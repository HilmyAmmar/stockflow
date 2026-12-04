package config

import "os"

const (
	defaultDatabaseURL = "postgres://stockflow:stockflow@localhost:5432/stockflow?sslmode=disable"
	defaultPort        = "8080"
)

type Config struct {
	DatabaseURL string
	Port        string
}

func Load() Config {
	return Config{
		DatabaseURL: envOr("DATABASE_URL", defaultDatabaseURL),
		Port:        envOr("PORT", defaultPort),
	}
}

func envOr(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
