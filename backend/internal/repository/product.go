package repository

import (
	"context"

	"github.com/jackc/pgx/v5"

	"stockflow/internal/domain"
)

type ListProductsParams struct {
	SearchPattern     string
	Filter            domain.ProductFilter
	LowStockThreshold int
	Limit             int
	Offset            int
}

const productFilterCondition = `
	($1 = '' OR p.sku ILIKE $1 OR p.name ILIKE $1)
	AND (
		$2 = 'all'
		OR ($2 = 'active' AND p.is_active)
		OR ($2 = 'inactive' AND NOT p.is_active)
		OR ($2 = 'low_stock' AND p.is_active AND p.stock <= $3)
	)`

func ListProducts(ctx context.Context, q Querier, params ListProductsParams) ([]domain.Product, error) {
	rows, err := q.Query(ctx, `
		SELECT p.id, p.sku, p.name, p.price, p.stock, p.is_active, p.created_at, m.last_movement_at
		FROM products p
		LEFT JOIN LATERAL (
			SELECT max(created_at) AS last_movement_at
			FROM stock_movements
			WHERE product_id = p.id
		) m ON true
		WHERE `+productFilterCondition+`
		ORDER BY p.sku
		LIMIT $4 OFFSET $5`,
		params.SearchPattern, string(params.Filter), params.LowStockThreshold, params.Limit, params.Offset,
	)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, scanProduct)
}

func CountProducts(ctx context.Context, q Querier, params ListProductsParams) (int, error) {
	var total int
	err := q.QueryRow(ctx, `
		SELECT count(*)
		FROM products p
		WHERE `+productFilterCondition,
		params.SearchPattern, string(params.Filter), params.LowStockThreshold,
	).Scan(&total)
	return total, err
}

type InsertProductParams struct {
	SKU      string
	Name     string
	Price    int
	IsActive bool
}

func InsertProduct(ctx context.Context, q Querier, params InsertProductParams) (domain.Product, error) {
	rows, err := q.Query(ctx, `
		INSERT INTO products (sku, name, price, is_active)
		VALUES ($1, $2, $3, $4)
		RETURNING id, sku, name, price, stock, is_active, created_at, NULL::timestamptz`,
		params.SKU, params.Name, params.Price, params.IsActive,
	)
	if err != nil {
		return domain.Product{}, err
	}
	return pgx.CollectExactlyOneRow(rows, scanProduct)
}

func FindProductsBySKU(ctx context.Context, q Querier, skus []string) ([]domain.Product, error) {
	rows, err := q.Query(ctx, `
		SELECT id, sku, name, price, stock, is_active, created_at, NULL::timestamptz
		FROM products
		WHERE sku = ANY($1)`,
		skus,
	)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, scanProduct)
}

func IncreaseStock(ctx context.Context, q Querier, productID, qty int) (domain.Product, error) {
	rows, err := q.Query(ctx, `
		UPDATE products SET stock = stock + $2
		WHERE id = $1
		RETURNING id, sku, name, price, stock, is_active, created_at, NULL::timestamptz`,
		productID, qty,
	)
	if err != nil {
		return domain.Product{}, err
	}
	return pgx.CollectExactlyOneRow(rows, scanProduct)
}

func DecreaseStock(ctx context.Context, q Querier, productID, qty int) (domain.Product, error) {
	rows, err := q.Query(ctx, `
		UPDATE products SET stock = stock - $2
		WHERE id = $1 AND stock >= $2
		RETURNING id, sku, name, price, stock, is_active, created_at, NULL::timestamptz`,
		productID, qty,
	)
	if err != nil {
		return domain.Product{}, err
	}
	return pgx.CollectExactlyOneRow(rows, scanProduct)
}

func FindProductStock(ctx context.Context, q Querier, productID int) (int, error) {
	var stock int
	err := q.QueryRow(ctx, `SELECT stock FROM products WHERE id = $1`, productID).Scan(&stock)
	return stock, err
}

func SummarizeProducts(ctx context.Context, q Querier, lowStockThreshold int) (domain.ProductSummary, error) {
	var summary domain.ProductSummary
	err := q.QueryRow(ctx, `
		SELECT
			count(*),
			count(*) FILTER (WHERE is_active),
			COALESCE(sum(price::bigint * stock) FILTER (WHERE is_active), 0),
			count(*) FILTER (WHERE is_active AND stock <= $1)
		FROM products`,
		lowStockThreshold,
	).Scan(&summary.TotalProducts, &summary.ActiveProducts, &summary.TotalStockValue, &summary.LowStockCount)
	return summary, err
}

type UpdateProductParams struct {
	Name     string
	Price    int
	IsActive bool
}

func UpdateProduct(ctx context.Context, q Querier, productID int, params UpdateProductParams) (domain.Product, error) {
	rows, err := q.Query(ctx, `
		UPDATE products SET name = $2, price = $3, is_active = $4
		WHERE id = $1
		RETURNING id, sku, name, price, stock, is_active, created_at,
			(SELECT max(created_at) FROM stock_movements WHERE product_id = products.id)`,
		productID, params.Name, params.Price, params.IsActive,
	)
	if err != nil {
		return domain.Product{}, err
	}
	return pgx.CollectExactlyOneRow(rows, scanProduct)
}

func ProductHasHistory(ctx context.Context, q Querier, productID int) (bool, error) {
	var hasHistory bool
	err := q.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM stock_movements WHERE product_id = $1)
			OR EXISTS (SELECT 1 FROM sales_order_items i JOIN products p ON p.sku = i.sku WHERE p.id = $1)`,
		productID,
	).Scan(&hasHistory)
	return hasHistory, err
}

func DeleteProduct(ctx context.Context, q Querier, productID int) (bool, error) {
	tag, err := q.Exec(ctx, `DELETE FROM products WHERE id = $1`, productID)
	return tag.RowsAffected() == 1, err
}

func AnyProductExists(ctx context.Context, q Querier) (bool, error) {
	var exists bool
	err := q.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM products)`).Scan(&exists)
	return exists, err
}

func scanProduct(row pgx.CollectableRow) (domain.Product, error) {
	var product domain.Product
	err := row.Scan(
		&product.ID,
		&product.SKU,
		&product.Name,
		&product.Price,
		&product.Stock,
		&product.IsActive,
		&product.CreatedAt,
		&product.LastMovementAt,
	)
	return product, err
}
