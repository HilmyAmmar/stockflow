package handler

import (
	"net/http"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"stockflow/internal/apperr"
	"stockflow/internal/domain"
	"stockflow/internal/service"
)

type createOrderRequest struct {
	Customer string `json:"customer"`
	Items    []struct {
		SKU string `json:"sku"`
		Qty int    `json:"qty"`
	} `json:"items"`
}

type orderItemResponse struct {
	SKU       string `json:"sku"`
	Name      string `json:"name"`
	Qty       int    `json:"qty"`
	UnitPrice int    `json:"unit_price"`
	LineTotal int64  `json:"line_total"`
}

type orderResponse struct {
	ID          int                 `json:"id"`
	Customer    string              `json:"customer"`
	Status      string              `json:"status"`
	Total       int64               `json:"total"`
	CreatedAt   time.Time           `json:"created_at"`
	CancelledAt *time.Time          `json:"cancelled_at"`
	Items       []orderItemResponse `json:"items"`
}

func toOrderResponse(order domain.Order) orderResponse {
	response := orderResponse{
		ID:        order.ID,
		Customer:  order.Customer,
		Status:    string(order.Status),
		Total:     order.Total,
		CreatedAt: order.CreatedAt.UTC(),
		Items:     make([]orderItemResponse, 0, len(order.Items)),
	}
	if order.CancelledAt != nil {
		cancelledAt := order.CancelledAt.UTC()
		response.CancelledAt = &cancelledAt
	}
	for _, item := range order.Items {
		response.Items = append(response.Items, orderItemResponse{
			SKU:       item.SKU,
			Name:      item.Name,
			Qty:       item.Qty,
			UnitPrice: item.UnitPrice,
			LineTotal: int64(item.Qty) * int64(item.UnitPrice),
		})
	}
	return response
}

func createOrderHandler(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var request createOrderRequest
		if err := decodeJSON(w, r, &request); err != nil {
			writeError(w, r, err)
			return
		}
		input := service.CreateOrderInput{Customer: request.Customer}
		for _, item := range request.Items {
			input.Items = append(input.Items, service.OrderItemInput{SKU: item.SKU, Qty: item.Qty})
		}

		order, err := service.CreateOrder(r.Context(), pool, input)
		if err != nil {
			writeError(w, r, err)
			return
		}
		writeJSON(w, http.StatusCreated, toOrderResponse(order))
	}
}

func getOrderHandler(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		orderID, ok := pathID(r)
		if !ok {
			writeError(w, r, apperr.NotFound("Order not found."))
			return
		}
		order, err := service.GetOrder(r.Context(), pool, orderID)
		if err != nil {
			writeError(w, r, err)
			return
		}
		writeJSON(w, http.StatusOK, toOrderResponse(order))
	}
}

func cancelOrderHandler(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		orderID, ok := pathID(r)
		if !ok {
			writeError(w, r, apperr.NotFound("Order not found."))
			return
		}
		order, err := service.CancelOrder(r.Context(), pool, orderID)
		if err != nil {
			writeError(w, r, err)
			return
		}
		writeJSON(w, http.StatusOK, toOrderResponse(order))
	}
}
