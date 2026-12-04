package handler

import (
	"net/http"

	"github.com/jackc/pgx/v5/pgxpool"
)

func New(pool *pgxpool.Pool) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", healthHandler(pool))
	mux.HandleFunc("GET /api/products", listProductsHandler(pool))
	mux.HandleFunc("POST /api/products", createProductHandler(pool))
	mux.HandleFunc("GET /api/products/summary", productSummaryHandler(pool))
	mux.HandleFunc("PUT /api/products/{id}", updateProductHandler(pool))
	mux.HandleFunc("DELETE /api/products/{id}", deleteProductHandler(pool))
	mux.HandleFunc("POST /api/products/{id}/stock", adjustStockHandler(pool))
	mux.HandleFunc("GET /api/products/{id}/movements", listMovementsHandler(pool))
	mux.HandleFunc("POST /api/orders", createOrderHandler(pool))
	mux.HandleFunc("GET /api/orders/{id}", getOrderHandler(pool))
	mux.HandleFunc("POST /api/orders/{id}/cancel", cancelOrderHandler(pool))
	mux.HandleFunc("/api/", apiNotFound)
	return logRequests(recoverPanics(mux))
}
