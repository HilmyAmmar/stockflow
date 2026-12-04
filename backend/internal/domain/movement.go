package domain

import "time"

type MovementType string

const (
	MovementIn  MovementType = "in"
	MovementOut MovementType = "out"
)

func (t MovementType) Valid() bool {
	return t == MovementIn || t == MovementOut
}

type Movement struct {
	ID        int
	ProductID int
	Type      MovementType
	Qty       int
	Note      string
	OrderID   *int
	CreatedAt time.Time
}
