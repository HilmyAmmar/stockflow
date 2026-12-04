package repository

import (
	"context"

	"github.com/jackc/pgx/v5"

	"stockflow/internal/domain"
)

type InsertMovementParams struct {
	ProductID int
	Type      domain.MovementType
	Qty       int
	Note      string
	OrderID   *int
}

func InsertMovement(ctx context.Context, q Querier, params InsertMovementParams) (domain.Movement, error) {
	rows, err := q.Query(ctx, `
		INSERT INTO stock_movements (product_id, type, qty, note, order_id)
		VALUES ($1, $2, $3, NULLIF($4, ''), $5)
		RETURNING id, product_id, type, qty, COALESCE(note, ''), order_id, created_at`,
		params.ProductID, string(params.Type), params.Qty, params.Note, params.OrderID,
	)
	if err != nil {
		return domain.Movement{}, err
	}
	return pgx.CollectExactlyOneRow(rows, scanMovement)
}

func ListMovements(ctx context.Context, q Querier, productID int) ([]domain.Movement, error) {
	rows, err := q.Query(ctx, `
		SELECT id, product_id, type, qty, COALESCE(note, ''), order_id, created_at
		FROM stock_movements
		WHERE product_id = $1
		ORDER BY created_at DESC, id DESC`,
		productID,
	)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, scanMovement)
}

func scanMovement(row pgx.CollectableRow) (domain.Movement, error) {
	var movement domain.Movement
	err := row.Scan(
		&movement.ID,
		&movement.ProductID,
		&movement.Type,
		&movement.Qty,
		&movement.Note,
		&movement.OrderID,
		&movement.CreatedAt,
	)
	return movement, err
}
