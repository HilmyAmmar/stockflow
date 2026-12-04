package service

import (
	"context"
	"errors"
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
	maxMovementQty = 1000000
	maxNoteLength  = 200
)

type AdjustStockInput struct {
	Type domain.MovementType
	Qty  int
	Note string
}

func AdjustStock(ctx context.Context, pool *pgxpool.Pool, productID int, input AdjustStockInput) (domain.Product, error) {
	input.Note = strings.TrimSpace(input.Note)
	if err := validateAdjustStock(input); err != nil {
		return domain.Product{}, err
	}

	var product domain.Product
	err := pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		var err error
		if input.Type == domain.MovementIn {
			product, err = repository.IncreaseStock(ctx, tx, productID, input.Qty)
		} else {
			product, err = repository.DecreaseStock(ctx, tx, productID, input.Qty)
		}
		if errors.Is(err, pgx.ErrNoRows) {
			return stockRefusal(ctx, tx, productID)
		}
		if err != nil {
			return fmt.Errorf("update stock: %w", err)
		}

		movement, err := repository.InsertMovement(ctx, tx, repository.InsertMovementParams{
			ProductID: productID,
			Type:      input.Type,
			Qty:       input.Qty,
			Note:      input.Note,
		})
		if err != nil {
			return fmt.Errorf("insert movement: %w", err)
		}
		product.LastMovementAt = &movement.CreatedAt
		return nil
	})
	if err != nil {
		return domain.Product{}, err
	}
	return product, nil
}

func ListMovements(ctx context.Context, pool *pgxpool.Pool, productID int) ([]domain.Movement, error) {
	if _, err := repository.FindProductStock(ctx, pool, productID); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, productNotFound()
		}
		return nil, fmt.Errorf("find product: %w", err)
	}
	movements, err := repository.ListMovements(ctx, pool, productID)
	if err != nil {
		return nil, fmt.Errorf("list movements: %w", err)
	}
	return movements, nil
}

func stockRefusal(ctx context.Context, tx pgx.Tx, productID int) error {
	available, err := repository.FindProductStock(ctx, tx, productID)
	if errors.Is(err, pgx.ErrNoRows) {
		return productNotFound()
	}
	if err != nil {
		return fmt.Errorf("read stock: %w", err)
	}
	return apperr.InsufficientStock("", available)
}

func productNotFound() error {
	return apperr.NotFound("Product not found.")
}

func validateAdjustStock(input AdjustStockInput) error {
	var fields []apperr.FieldError
	if !input.Type.Valid() {
		fields = append(fields, apperr.FieldError{Field: "type", Message: "must be in or out"})
	}
	if input.Qty < 1 || input.Qty > maxMovementQty {
		fields = append(fields, apperr.FieldError{Field: "qty", Message: fmt.Sprintf("must be between 1 and %d", maxMovementQty)})
	}
	if utf8.RuneCountInString(input.Note) > maxNoteLength {
		fields = append(fields, apperr.FieldError{Field: "note", Message: fmt.Sprintf("must be at most %d characters", maxNoteLength)})
	}
	if len(fields) > 0 {
		return apperr.Validation("Some fields are invalid.", fields...)
	}
	return nil
}
