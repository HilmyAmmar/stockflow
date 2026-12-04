package handler

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"stockflow/internal/apperr"
)

const internalErrorMessage = "Something went wrong on the server. Please try again."

var statusByCode = map[apperr.Code]int{
	apperr.CodeValidationFailed:      http.StatusBadRequest,
	apperr.CodeNotFound:              http.StatusNotFound,
	apperr.CodeSKUAlreadyExists:      http.StatusConflict,
	apperr.CodeInsufficientStock:     http.StatusConflict,
	apperr.CodeProductHasHistory:     http.StatusConflict,
	apperr.CodeOrderAlreadyCancelled: http.StatusConflict,
	apperr.CodeInternal:              http.StatusInternalServerError,
}

type fieldErrorPayload struct {
	Field   string `json:"field"`
	Message string `json:"message"`
}

type errorPayload struct {
	Code      apperr.Code         `json:"code"`
	Message   string              `json:"message"`
	Fields    []fieldErrorPayload `json:"fields,omitempty"`
	SKU       string              `json:"sku,omitempty"`
	Available *int                `json:"available,omitempty"`
}

type errorEnvelope struct {
	Error errorPayload `json:"error"`
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		slog.Error("write response", "error", err)
	}
}

func writeError(w http.ResponseWriter, r *http.Request, err error) {
	var appErr *apperr.Error
	if !errors.As(err, &appErr) {
		slog.Error("request failed", "method", r.Method, "path", r.URL.Path, "error", err)
		appErr = &apperr.Error{Code: apperr.CodeInternal, Message: internalErrorMessage}
	}
	status, ok := statusByCode[appErr.Code]
	if !ok {
		status = http.StatusInternalServerError
	}
	writeJSON(w, status, errorEnvelope{Error: toErrorPayload(appErr)})
}

func toErrorPayload(appErr *apperr.Error) errorPayload {
	payload := errorPayload{
		Code:      appErr.Code,
		Message:   appErr.Message,
		SKU:       appErr.SKU,
		Available: appErr.Available,
	}
	for _, field := range appErr.Fields {
		payload.Fields = append(payload.Fields, fieldErrorPayload{Field: field.Field, Message: field.Message})
	}
	return payload
}
