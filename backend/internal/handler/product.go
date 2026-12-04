package handler

import (
	"net/http"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"stockflow/internal/apperr"
	"stockflow/internal/domain"
	"stockflow/internal/service"
)

type productResponse struct {
	ID             int        `json:"id"`
	SKU            string     `json:"sku"`
	Name           string     `json:"name"`
	Price          int        `json:"price"`
	Stock          int        `json:"stock"`
	IsActive       bool       `json:"is_active"`
	CreatedAt      time.Time  `json:"created_at"`
	LastMovementAt *time.Time `json:"last_movement_at"`
}

type productListResponse struct {
	Data  []productResponse `json:"data"`
	Page  int               `json:"page"`
	Limit int               `json:"limit"`
	Total int               `json:"total"`
}

func toProductResponse(product domain.Product) productResponse {
	response := productResponse{
		ID:        product.ID,
		SKU:       product.SKU,
		Name:      product.Name,
		Price:     product.Price,
		Stock:     product.Stock,
		IsActive:  product.IsActive,
		CreatedAt: product.CreatedAt.UTC(),
	}
	if product.LastMovementAt != nil {
		lastMovementAt := product.LastMovementAt.UTC()
		response.LastMovementAt = &lastMovementAt
	}
	return response
}

func listProductsHandler(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		query := r.URL.Query()
		var fields []apperr.FieldError
		page := intQueryParam(query, "page", 1, &fields)
		limit := intQueryParam(query, "limit", service.DefaultProductPageLimit, &fields)
		if len(fields) > 0 {
			writeError(w, r, apperr.Validation("Some query parameters are invalid.", fields...))
			return
		}
		filter := domain.ProductFilter(query.Get("filter"))
		if filter == "" {
			filter = domain.ProductFilterAll
		}

		result, err := service.ListProducts(r.Context(), pool, service.ListProductsInput{
			Search: query.Get("search"),
			Filter: filter,
			Page:   page,
			Limit:  limit,
		})
		if err != nil {
			writeError(w, r, err)
			return
		}

		response := productListResponse{
			Data:  make([]productResponse, 0, len(result.Products)),
			Page:  result.Page,
			Limit: result.Limit,
			Total: result.Total,
		}
		for _, product := range result.Products {
			response.Data = append(response.Data, toProductResponse(product))
		}
		writeJSON(w, http.StatusOK, response)
	}
}
