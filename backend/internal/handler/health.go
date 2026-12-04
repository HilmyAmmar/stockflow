package handler

import (
	"net/http"

	"github.com/jackc/pgx/v5/pgxpool"

	"stockflow/internal/apperr"
	"stockflow/internal/service"
)

type healthResponse struct {
	Status string `json:"status"`
}

func healthHandler(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if err := service.CheckHealth(r.Context(), pool); err != nil {
			writeError(w, r, err)
			return
		}
		writeJSON(w, http.StatusOK, healthResponse{Status: "ok"})
	}
}

func apiNotFound(w http.ResponseWriter, r *http.Request) {
	writeError(w, r, apperr.NotFound("This endpoint does not exist."))
}
