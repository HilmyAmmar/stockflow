package domain

import "time"

const LowStockThreshold = 10

type Product struct {
	ID             int
	SKU            string
	Name           string
	Price          int
	Stock          int
	IsActive       bool
	CreatedAt      time.Time
	LastMovementAt *time.Time
}

type ProductSummary struct {
	TotalProducts   int
	ActiveProducts  int
	TotalStockValue int64
	LowStockCount   int
}

type ProductFilter string

const (
	ProductFilterAll      ProductFilter = "all"
	ProductFilterActive   ProductFilter = "active"
	ProductFilterInactive ProductFilter = "inactive"
	ProductFilterLowStock ProductFilter = "low_stock"
)

func (f ProductFilter) Valid() bool {
	switch f {
	case ProductFilterAll, ProductFilterActive, ProductFilterInactive, ProductFilterLowStock:
		return true
	}
	return false
}
