package handler

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"stockflow/internal/apperr"
)

type decodeTarget struct {
	Name string `json:"name"`
	Qty  int    `json:"qty"`
}

func TestDecodingRefusesBodiesThatAreNotExactlyOneKnownObject(t *testing.T) {
	cases := []struct {
		name        string
		body        string
		wantMessage string
		wantField   apperr.FieldError
	}{
		{name: "empty body", body: "", wantMessage: "Request body is required."},
		{name: "malformed json", body: `{"name":`, wantMessage: "Request body is not valid JSON."},
		{name: "broken syntax", body: `{"name" "x"}`, wantMessage: "Request body is not valid JSON."},
		{name: "not an object", body: `[1,2]`, wantMessage: "Request body must be a JSON object."},
		{name: "two objects", body: `{"name":"a"}{"name":"b"}`, wantMessage: "Request body must contain a single JSON object."},
		{
			name:        "unknown field",
			body:        `{"name":"a","price":100}`,
			wantMessage: "Some fields are invalid.",
			wantField:   apperr.FieldError{Field: "price", Message: "is not an accepted field"},
		},
		{
			name:        "decimal where an integer belongs",
			body:        `{"qty":1.5}`,
			wantMessage: "Some fields are invalid.",
			wantField:   apperr.FieldError{Field: "qty", Message: "must be an integer"},
		},
		{
			name:        "string where an integer belongs",
			body:        `{"qty":"3"}`,
			wantMessage: "Some fields are invalid.",
			wantField:   apperr.FieldError{Field: "qty", Message: "must be an integer"},
		},
		{
			name:        "body over the limit",
			body:        `{"name":"` + strings.Repeat("a", maxBodyBytes) + `"}`,
			wantMessage: "Request body must be at most 1048576 bytes.",
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			request := httptest.NewRequest(http.MethodPost, "/api/products", strings.NewReader(tc.body))
			var target decodeTarget
			err := decodeJSON(httptest.NewRecorder(), request, &target)

			var appErr *apperr.Error
			if !errors.As(err, &appErr) {
				t.Fatalf("err = %v, want an *apperr.Error", err)
			}
			if appErr.Code != apperr.CodeValidationFailed {
				t.Errorf("code = %s, want VALIDATION_FAILED", appErr.Code)
			}
			if appErr.Message != tc.wantMessage {
				t.Errorf("message = %q, want %q", appErr.Message, tc.wantMessage)
			}
			if tc.wantField != (apperr.FieldError{}) {
				if len(appErr.Fields) != 1 || appErr.Fields[0] != tc.wantField {
					t.Errorf("fields = %+v, want [%+v]", appErr.Fields, tc.wantField)
				}
			}
		})
	}
}

func TestDecodingAcceptsOneKnownObject(t *testing.T) {
	request := httptest.NewRequest(http.MethodPost, "/api/products", strings.NewReader(`{"name":"Gula Pasir 1kg","qty":3}`))
	var target decodeTarget
	if err := decodeJSON(httptest.NewRecorder(), request, &target); err != nil {
		t.Fatalf("err = %v", err)
	}
	if target.Name != "Gula Pasir 1kg" || target.Qty != 3 {
		t.Errorf("decoded %+v", target)
	}
}
