package domain

import "time"

type OrderStatus string

const (
	OrderCreated   OrderStatus = "CREATED"
	OrderCancelled OrderStatus = "CANCELLED"
)

type Order struct {
	ID          int
	Customer    string
	Status      OrderStatus
	Total       int64
	CreatedAt   time.Time
	CancelledAt *time.Time
	Items       []OrderItem
}

type OrderItem struct {
	ProductID int
	SKU       string
	Name      string
	Qty       int
	UnitPrice int
}
