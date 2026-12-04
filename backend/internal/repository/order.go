package repository

import (
	"context"

	"github.com/jackc/pgx/v5"

	"stockflow/internal/domain"
)

const orderColumns = `id, customer, status, total, created_at, cancelled_at`

func InsertOrder(ctx context.Context, q Querier, customer string, total int64) (domain.Order, error) {
	rows, err := q.Query(ctx, `
		INSERT INTO sales_orders (customer, total)
		VALUES ($1, $2)
		RETURNING `+orderColumns,
		customer, total,
	)
	if err != nil {
		return domain.Order{}, err
	}
	return pgx.CollectExactlyOneRow(rows, scanOrder)
}

func InsertOrderItem(ctx context.Context, q Querier, orderID int, item domain.OrderItem) error {
	_, err := q.Exec(ctx, `
		INSERT INTO sales_order_items (order_id, sku, qty, unit_price)
		VALUES ($1, $2, $3, $4)`,
		orderID, item.SKU, item.Qty, item.UnitPrice,
	)
	return err
}

func FindOrder(ctx context.Context, q Querier, orderID int) (domain.Order, error) {
	rows, err := q.Query(ctx, `SELECT `+orderColumns+` FROM sales_orders WHERE id = $1`, orderID)
	if err != nil {
		return domain.Order{}, err
	}
	return pgx.CollectExactlyOneRow(rows, scanOrder)
}

func CancelOrder(ctx context.Context, q Querier, orderID int) (domain.Order, error) {
	rows, err := q.Query(ctx, `
		UPDATE sales_orders SET status = 'CANCELLED', cancelled_at = now()
		WHERE id = $1 AND status = 'CREATED'
		RETURNING `+orderColumns,
		orderID,
	)
	if err != nil {
		return domain.Order{}, err
	}
	return pgx.CollectExactlyOneRow(rows, scanOrder)
}

func ListOrderItems(ctx context.Context, q Querier, orderID int) ([]domain.OrderItem, error) {
	rows, err := q.Query(ctx, `
		SELECT p.id, i.sku, p.name, i.qty, i.unit_price
		FROM sales_order_items i
		JOIN products p ON p.sku = i.sku
		WHERE i.order_id = $1
		ORDER BY i.sku`,
		orderID,
	)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (domain.OrderItem, error) {
		var item domain.OrderItem
		err := row.Scan(&item.ProductID, &item.SKU, &item.Name, &item.Qty, &item.UnitPrice)
		return item, err
	})
}

func scanOrder(row pgx.CollectableRow) (domain.Order, error) {
	var order domain.Order
	err := row.Scan(&order.ID, &order.Customer, &order.Status, &order.Total, &order.CreatedAt, &order.CancelledAt)
	return order, err
}
