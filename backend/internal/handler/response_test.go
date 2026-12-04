package handler

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"stockflow/internal/apperr"
)

func intPointer(value int) *int {
	return &value
}

func TestErrorsAreWrittenInTheEnvelopeWithTheirStatus(t *testing.T) {
	cases := []struct {
		name       string
		err        error
		wantStatus int
		wantBody   string
	}{
		{
			name:       "validation lists every field",
			err:        apperr.Validation("Some fields are invalid.", apperr.FieldError{Field: "items[1].qty", Message: "must be greater than 0"}),
			wantStatus: http.StatusBadRequest,
			wantBody:   `{"error":{"code":"VALIDATION_FAILED","message":"Some fields are invalid.","fields":[{"field":"items[1].qty","message":"must be greater than 0"}]}}`,
		},
		{
			name:       "insufficient stock keeps an available count of zero",
			err:        &apperr.Error{Code: apperr.CodeInsufficientStock, Message: "Not enough stock.", SKU: "IDM-GRG-85", Available: intPointer(0)},
			wantStatus: http.StatusConflict,
			wantBody:   `{"error":{"code":"INSUFFICIENT_STOCK","message":"Not enough stock.","sku":"IDM-GRG-85","available":0}}`,
		},
		{
			name:       "not found",
			err:        apperr.NotFound("Product not found."),
			wantStatus: http.StatusNotFound,
			wantBody:   `{"error":{"code":"NOT_FOUND","message":"Product not found."}}`,
		},
		{
			name:       "an unexpected error leaks nothing",
			err:        errors.New(`ERROR: relation "products" does not exist (SQLSTATE 42P01)`),
			wantStatus: http.StatusInternalServerError,
			wantBody:   `{"error":{"code":"INTERNAL","message":"` + internalErrorMessage + `"}}`,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			writeError(recorder, httptest.NewRequest(http.MethodGet, "/api/products", nil), tc.err)

			if recorder.Code != tc.wantStatus {
				t.Errorf("status = %d, want %d", recorder.Code, tc.wantStatus)
			}
			if got := strings.TrimSpace(recorder.Body.String()); got != tc.wantBody {
				t.Errorf("body = %s\nwant   %s", got, tc.wantBody)
			}
			if got := recorder.Header().Get("Content-Type"); got != "application/json" {
				t.Errorf("content type = %q", got)
			}
		})
	}
}

func TestAnUnknownAPIPathAnswersNotFoundInTheEnvelope(t *testing.T) {
	recorder := httptest.NewRecorder()
	New(nil).ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/api/nothing-here", nil))

	if recorder.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want 404", recorder.Code)
	}
	want := `{"error":{"code":"NOT_FOUND","message":"This endpoint does not exist."}}`
	if got := strings.TrimSpace(recorder.Body.String()); got != want {
		t.Errorf("body = %s", got)
	}
}

func TestAPanicBecomesAnInternalErrorInTheEnvelope(t *testing.T) {
	panicking := http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		panic("boom")
	})
	recorder := httptest.NewRecorder()
	recoverPanics(panicking).ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/api/products", nil))

	if recorder.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want 500", recorder.Code)
	}
	if strings.Contains(recorder.Body.String(), "boom") {
		t.Errorf("panic value leaked into the response: %s", recorder.Body.String())
	}
}
