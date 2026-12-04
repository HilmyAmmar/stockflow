package service

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"stockflow/internal/apperr"
	"stockflow/internal/domain"
	"stockflow/internal/repository"
)

const (
	maxCustomerLength = 100
	maxOrderItems     = 50
)

type OrderItemInput struct {
	SKU string
	Qty int
}

type CreateOrderInput struct {
	Customer string
	Items    []OrderItemInput
}

func CreateOrder(ctx context.Context, pool *pgxpool.Pool, input CreateOrderInput) (domain.Order, error) {
	input.Customer = strings.TrimSpace(input.Customer)
	for i := range input.Items {
		input.Items[i].SKU = strings.TrimSpace(input.Items[i].SKU)
	}

	products, err := findOrderedProducts(ctx, pool, input.Items)
	if err != nil {
		return domain.Order{}, err
	}
	if err := validateOrder(input, products); err != nil {
		return domain.Order{}, err
	}

	sorted := slices.Clone(input.Items)
	slices.SortFunc(sorted, func(a, b OrderItemInput) int { return strings.Compare(a.SKU, b.SKU) })

	var order domain.Order
	err = pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		items := make([]domain.OrderItem, 0, len(sorted))
		var total int64
		for _, item := range sorted {
			product, err := repository.DecreaseStock(ctx, tx, products[item.SKU].ID, item.Qty)
			if errors.Is(err, pgx.ErrNoRows) {
				available, err := repository.FindProductStock(ctx, tx, products[item.SKU].ID)
				if err != nil {
					return fmt.Errorf("read stock of %s: %w", item.SKU, err)
				}
				return apperr.InsufficientStock(item.SKU, available)
			}
			if err != nil {
				return fmt.Errorf("take stock of %s: %w", item.SKU, err)
			}
			items = append(items, domain.OrderItem{
				ProductID: product.ID,
				SKU:       product.SKU,
				Name:      product.Name,
				Qty:       item.Qty,
				UnitPrice: product.Price,
			})
			total += int64(item.Qty) * int64(product.Price)
		}

		order, err = repository.InsertOrder(ctx, tx, input.Customer, total)
		if err != nil {
			return fmt.Errorf("insert order: %w", err)
		}
		for _, item := range items {
			if err := repository.InsertOrderItem(ctx, tx, order.ID, item); err != nil {
				return fmt.Errorf("insert order item %s: %w", item.SKU, err)
			}
			if _, err := repository.InsertMovement(ctx, tx, repository.InsertMovementParams{
				ProductID: item.ProductID,
				Type:      domain.MovementOut,
				Qty:       item.Qty,
				Note:      fmt.Sprintf("Order #%d", order.ID),
				OrderID:   &order.ID,
			}); err != nil {
				return fmt.Errorf("insert movement for %s: %w", item.SKU, err)
			}
		}
		order.Items = items
		return nil
	})
	if err != nil {
		return domain.Order{}, err
	}
	return order, nil
}

func GetOrder(ctx context.Context, pool *pgxpool.Pool, orderID int) (domain.Order, error) {
	order, err := repository.FindOrder(ctx, pool, orderID)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Order{}, orderNotFound()
	}
	if err != nil {
		return domain.Order{}, fmt.Errorf("find order: %w", err)
	}
	order.Items, err = repository.ListOrderItems(ctx, pool, orderID)
	if err != nil {
		return domain.Order{}, fmt.Errorf("list order items: %w", err)
	}
	return order, nil
}

func CancelOrder(ctx context.Context, pool *pgxpool.Pool, orderID int) (domain.Order, error) {
	var order domain.Order
	err := pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		var err error
		order, err = repository.CancelOrder(ctx, tx, orderID)
		if errors.Is(err, pgx.ErrNoRows) {
			if _, err := repository.FindOrder(ctx, tx, orderID); errors.Is(err, pgx.ErrNoRows) {
				return orderNotFound()
			} else if err != nil {
				return fmt.Errorf("find order: %w", err)
			}
			return apperr.OrderAlreadyCancelled()
		}
		if err != nil {
			return fmt.Errorf("cancel order: %w", err)
		}

		order.Items, err = repository.ListOrderItems(ctx, tx, orderID)
		if err != nil {
			return fmt.Errorf("list order items: %w", err)
		}
		for _, item := range order.Items {
			if _, err := repository.IncreaseStock(ctx, tx, item.ProductID, item.Qty); err != nil {
				return fmt.Errorf("restore stock of %s: %w", item.SKU, err)
			}
			if _, err := repository.InsertMovement(ctx, tx, repository.InsertMovementParams{
				ProductID: item.ProductID,
				Type:      domain.MovementIn,
				Qty:       item.Qty,
				Note:      fmt.Sprintf("Cancel order #%d", orderID),
				OrderID:   &orderID,
			}); err != nil {
				return fmt.Errorf("insert movement for %s: %w", item.SKU, err)
			}
		}
		return nil
	})
	if err != nil {
		return domain.Order{}, err
	}
	return order, nil
}

func findOrderedProducts(ctx context.Context, pool *pgxpool.Pool, items []OrderItemInput) (map[string]domain.Product, error) {
	skus := make([]string, 0, len(items))
	for _, item := range items {
		if item.SKU != "" {
			skus = append(skus, item.SKU)
		}
	}
	found, err := repository.FindProductsBySKU(ctx, pool, skus)
	if err != nil {
		return nil, fmt.Errorf("find ordered products: %w", err)
	}
	products := make(map[string]domain.Product, len(found))
	for _, product := range found {
		products[product.SKU] = product
	}
	return products, nil
}

func validateOrder(input CreateOrderInput, products map[string]domain.Product) error {
	var fields []apperr.FieldError
	switch {
	case input.Customer == "":
		fields = append(fields, apperr.FieldError{Field: "customer", Message: "is required"})
	case utf8.RuneCountInString(input.Customer) > maxCustomerLength:
		fields = append(fields, apperr.FieldError{Field: "customer", Message: fmt.Sprintf("must be at most %d characters", maxCustomerLength)})
	}
	switch {
	case len(input.Items) == 0:
		fields = append(fields, apperr.FieldError{Field: "items", Message: "must contain at least one item"})
	case len(input.Items) > maxOrderItems:
		fields = append(fields, apperr.FieldError{Field: "items", Message: fmt.Sprintf("must contain at most %d items", maxOrderItems)})
	}

	seen := make(map[string]bool, len(input.Items))
	for i, item := range input.Items {
		skuField := fmt.Sprintf("items[%d].sku", i)
		product, known := products[item.SKU]
		switch {
		case item.SKU == "":
			fields = append(fields, apperr.FieldError{Field: skuField, Message: "is required"})
		case seen[item.SKU]:
			fields = append(fields, apperr.FieldError{Field: skuField, Message: "appears more than once in this order"})
		case !known:
			fields = append(fields, apperr.FieldError{Field: skuField, Message: "is not a known SKU"})
		case !product.IsActive:
			fields = append(fields, apperr.FieldError{Field: skuField, Message: "is inactive and cannot be ordered"})
		}
		seen[item.SKU] = true
		if item.Qty < 1 || item.Qty > maxMovementQty {
			fields = append(fields, apperr.FieldError{Field: fmt.Sprintf("items[%d].qty", i), Message: fmt.Sprintf("must be between 1 and %d", maxMovementQty)})
		}
	}

	if len(fields) > 0 {
		return apperr.Validation("The order has some problems.", fields...)
	}
	return nil
}

func orderNotFound() error {
	return apperr.NotFound("Order not found.")
}
