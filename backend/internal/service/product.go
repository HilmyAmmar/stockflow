package service

import (
	"context"
	"fmt"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"stockflow/internal/apperr"
	"stockflow/internal/domain"
	"stockflow/internal/repository"
)

const (
	DefaultProductPageLimit = 20
	MaxProductPageLimit     = 100
	maxProductPage          = 100000
	maxSearchLength         = 100
)

type ListProductsInput struct {
	Search string
	Filter domain.ProductFilter
	Page   int
	Limit  int
}

type ProductPage struct {
	Products []domain.Product
	Page     int
	Limit    int
	Total    int
}

func ListProducts(ctx context.Context, pool *pgxpool.Pool, input ListProductsInput) (ProductPage, error) {
	search := strings.TrimSpace(input.Search)
	if err := validateListProducts(search, input); err != nil {
		return ProductPage{}, err
	}

	params := repository.ListProductsParams{
		SearchPattern:     containsPattern(search),
		Filter:            input.Filter,
		LowStockThreshold: domain.LowStockThreshold,
		Limit:             input.Limit,
		Offset:            (input.Page - 1) * input.Limit,
	}
	result := ProductPage{Page: input.Page, Limit: input.Limit}

	snapshot := pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly}
	err := pgx.BeginTxFunc(ctx, pool, snapshot, func(tx pgx.Tx) error {
		total, err := repository.CountProducts(ctx, tx, params)
		if err != nil {
			return fmt.Errorf("count products: %w", err)
		}
		products, err := repository.ListProducts(ctx, tx, params)
		if err != nil {
			return fmt.Errorf("list products: %w", err)
		}
		result.Total = total
		result.Products = products
		return nil
	})
	if err != nil {
		return ProductPage{}, err
	}
	return result, nil
}

func validateListProducts(search string, input ListProductsInput) error {
	var fields []apperr.FieldError
	if utf8.RuneCountInString(search) > maxSearchLength {
		fields = append(fields, apperr.FieldError{Field: "search", Message: fmt.Sprintf("must be at most %d characters", maxSearchLength)})
	}
	if !input.Filter.Valid() {
		fields = append(fields, apperr.FieldError{Field: "filter", Message: "must be one of all, active, inactive, low_stock"})
	}
	if input.Page < 1 || input.Page > maxProductPage {
		fields = append(fields, apperr.FieldError{Field: "page", Message: fmt.Sprintf("must be between 1 and %d", maxProductPage)})
	}
	if input.Limit < 1 || input.Limit > MaxProductPageLimit {
		fields = append(fields, apperr.FieldError{Field: "limit", Message: fmt.Sprintf("must be between 1 and %d", MaxProductPageLimit)})
	}
	if len(fields) > 0 {
		return apperr.Validation("Some query parameters are invalid.", fields...)
	}
	return nil
}

var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

func containsPattern(search string) string {
	if search == "" {
		return ""
	}
	return "%" + likeEscaper.Replace(search) + "%"
}
