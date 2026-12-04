package apperr

import "fmt"

type Code string

const (
	CodeValidationFailed      Code = "VALIDATION_FAILED"
	CodeNotFound              Code = "NOT_FOUND"
	CodeSKUAlreadyExists      Code = "SKU_ALREADY_EXISTS"
	CodeInsufficientStock     Code = "INSUFFICIENT_STOCK"
	CodeProductHasHistory     Code = "PRODUCT_HAS_HISTORY"
	CodeOrderAlreadyCancelled Code = "ORDER_ALREADY_CANCELLED"
	CodeInternal              Code = "INTERNAL"
)

type FieldError struct {
	Field   string
	Message string
}

type Error struct {
	Code      Code
	Message   string
	Fields    []FieldError
	SKU       string
	Available *int
}

func (e *Error) Error() string {
	return fmt.Sprintf("%s: %s", e.Code, e.Message)
}

func Validation(message string, fields ...FieldError) *Error {
	return &Error{Code: CodeValidationFailed, Message: message, Fields: fields}
}

func NotFound(message string) *Error {
	return &Error{Code: CodeNotFound, Message: message}
}

func OrderAlreadyCancelled() *Error {
	return &Error{Code: CodeOrderAlreadyCancelled, Message: "This order is already cancelled."}
}

func InsufficientStock(sku string, available int) *Error {
	return &Error{
		Code:      CodeInsufficientStock,
		Message:   fmt.Sprintf("Not enough stock: only %d available.", available),
		SKU:       sku,
		Available: &available,
	}
}
