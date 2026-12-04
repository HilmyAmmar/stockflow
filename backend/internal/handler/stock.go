package handler

import (
	"net/http"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"stockflow/internal/apperr"
	"stockflow/internal/domain"
	"stockflow/internal/service"
)

type adjustStockRequest struct {
	Type string `json:"type"`
	Qty  int    `json:"qty"`
	Note string `json:"note"`
}

type movementResponse struct {
	ID        int       `json:"id"`
	ProductID int       `json:"product_id"`
	Type      string    `json:"type"`
	Qty       int       `json:"qty"`
	Note      string    `json:"note"`
	OrderID   *int      `json:"order_id"`
	CreatedAt time.Time `json:"created_at"`
}

type movementListResponse struct {
	Data []movementResponse `json:"data"`
}

func adjustStockHandler(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		productID, ok := pathID(r)
		if !ok {
			writeError(w, r, apperr.NotFound("Product not found."))
			return
		}
		var request adjustStockRequest
		if err := decodeJSON(w, r, &request); err != nil {
			writeError(w, r, err)
			return
		}

		product, err := service.AdjustStock(r.Context(), pool, productID, service.AdjustStockInput{
			Type: domain.MovementType(request.Type),
			Qty:  request.Qty,
			Note: request.Note,
		})
		if err != nil {
			writeError(w, r, err)
			return
		}
		writeJSON(w, http.StatusOK, toProductResponse(product))
	}
}

func listMovementsHandler(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		productID, ok := pathID(r)
		if !ok {
			writeError(w, r, apperr.NotFound("Product not found."))
			return
		}

		movements, err := service.ListMovements(r.Context(), pool, productID)
		if err != nil {
			writeError(w, r, err)
			return
		}

		response := movementListResponse{Data: make([]movementResponse, 0, len(movements))}
		for _, movement := range movements {
			response.Data = append(response.Data, movementResponse{
				ID:        movement.ID,
				ProductID: movement.ProductID,
				Type:      string(movement.Type),
				Qty:       movement.Qty,
				Note:      movement.Note,
				OrderID:   movement.OrderID,
				CreatedAt: movement.CreatedAt.UTC(),
			})
		}
		writeJSON(w, http.StatusOK, response)
	}
}

func pathID(r *http.Request) (int, bool) {
	id, err := strconv.Atoi(r.PathValue("id"))
	return id, err == nil && id > 0
}
