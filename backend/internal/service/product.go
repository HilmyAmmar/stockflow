package service

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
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

const (
	maxSKULength         = 40
	maxProductNameLength = 120
	maxPrice             = 1000000000
)

var skuPattern = regexp.MustCompile(`^[A-Za-z0-9-]+$`)

type CreateProductInput struct {
	SKU      string
	Name     string
	Price    *int
	IsActive *bool
}

type UpdateProductInput struct {
	Name     string
	Price    *int
	IsActive *bool
}

func ProductSummary(ctx context.Context, pool *pgxpool.Pool) (domain.ProductSummary, error) {
	summary, err := repository.SummarizeProducts(ctx, pool, domain.LowStockThreshold)
	if err != nil {
		return domain.ProductSummary{}, fmt.Errorf("summarize products: %w", err)
	}
	return summary, nil
}

func CreateProduct(ctx context.Context, pool *pgxpool.Pool, input CreateProductInput) (domain.Product, error) {
	input.SKU = strings.TrimSpace(input.SKU)
	input.Name = strings.TrimSpace(input.Name)
	fields := validateSKU(input.SKU)
	fields = append(fields, validateProductDetails(input.Name, input.Price)...)
	if len(fields) > 0 {
		return domain.Product{}, apperr.Validation("The product has some problems.", fields...)
	}

	isActive := true
	if input.IsActive != nil {
		isActive = *input.IsActive
	}
	product, err := repository.InsertProduct(ctx, pool, repository.InsertProductParams{
		SKU:      input.SKU,
		Name:     input.Name,
		Price:    *input.Price,
		IsActive: isActive,
	})
	if isPgError(err, uniqueViolation) {
		return domain.Product{}, apperr.SKUAlreadyExists(input.SKU)
	}
	if err != nil {
		return domain.Product{}, fmt.Errorf("insert product: %w", err)
	}
	return product, nil
}

func UpdateProduct(ctx context.Context, pool *pgxpool.Pool, productID int, input UpdateProductInput) (domain.Product, error) {
	input.Name = strings.TrimSpace(input.Name)
	fields := validateProductDetails(input.Name, input.Price)
	if input.IsActive == nil {
		fields = append(fields, apperr.FieldError{Field: "is_active", Message: "is required"})
	}
	if len(fields) > 0 {
		return domain.Product{}, apperr.Validation("The product has some problems.", fields...)
	}

	product, err := repository.UpdateProduct(ctx, pool, productID, repository.UpdateProductParams{
		Name:     input.Name,
		Price:    *input.Price,
		IsActive: *input.IsActive,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Product{}, productNotFound()
	}
	if err != nil {
		return domain.Product{}, fmt.Errorf("update product: %w", err)
	}
	return product, nil
}

func DeleteProduct(ctx context.Context, pool *pgxpool.Pool, productID int) error {
	err := pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		hasHistory, err := repository.ProductHasHistory(ctx, tx, productID)
		if err != nil {
			return fmt.Errorf("check product history: %w", err)
		}
		if hasHistory {
			return apperr.ProductHasHistory()
		}
		deleted, err := repository.DeleteProduct(ctx, tx, productID)
		if err != nil {
			return fmt.Errorf("delete product: %w", err)
		}
		if !deleted {
			return productNotFound()
		}
		return nil
	})
	if isPgError(err, foreignKeyViolation) {
		return apperr.ProductHasHistory()
	}
	return err
}

func validateSKU(sku string) []apperr.FieldError {
	switch {
	case sku == "":
		return []apperr.FieldError{{Field: "sku", Message: "is required"}}
	case len(sku) > maxSKULength:
		return []apperr.FieldError{{Field: "sku", Message: fmt.Sprintf("must be at most %d characters", maxSKULength)}}
	case !skuPattern.MatchString(sku):
		return []apperr.FieldError{{Field: "sku", Message: "may only contain letters, digits and hyphens"}}
	}
	return nil
}

func validateProductDetails(name string, price *int) []apperr.FieldError {
	var fields []apperr.FieldError
	switch {
	case name == "":
		fields = append(fields, apperr.FieldError{Field: "name", Message: "is required"})
	case utf8.RuneCountInString(name) > maxProductNameLength:
		fields = append(fields, apperr.FieldError{Field: "name", Message: fmt.Sprintf("must be at most %d characters", maxProductNameLength)})
	}
	switch {
	case price == nil:
		fields = append(fields, apperr.FieldError{Field: "price", Message: "is required"})
	case *price < 0 || *price > maxPrice:
		fields = append(fields, apperr.FieldError{Field: "price", Message: fmt.Sprintf("must be between 0 and %d", maxPrice)})
	}
	return fields
}

const (
	foreignKeyViolation = "23503"
	uniqueViolation     = "23505"
)

func isPgError(err error, code string) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == code
}
