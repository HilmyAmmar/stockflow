package handler

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"reflect"
	"strconv"
	"strings"

	"stockflow/internal/apperr"
)

const maxBodyBytes = 1 << 20

func decodeJSON(w http.ResponseWriter, r *http.Request, dst any) error {
	r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(dst); err != nil {
		return bodyError(err)
	}
	if err := decoder.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		return apperr.Validation("Request body must contain a single JSON object.")
	}
	return nil
}

func bodyError(err error) error {
	var syntaxErr *json.SyntaxError
	var typeErr *json.UnmarshalTypeError
	var tooLargeErr *http.MaxBytesError
	switch {
	case errors.Is(err, io.EOF):
		return apperr.Validation("Request body is required.")
	case errors.As(err, &syntaxErr), errors.Is(err, io.ErrUnexpectedEOF):
		return apperr.Validation("Request body is not valid JSON.")
	case errors.As(err, &typeErr):
		if typeErr.Field == "" {
			return apperr.Validation("Request body must be a JSON object.")
		}
		return apperr.Validation("Some fields are invalid.", apperr.FieldError{
			Field:   typeErr.Field,
			Message: "must be " + describeKind(typeErr.Type),
		})
	case errors.As(err, &tooLargeErr):
		return apperr.Validation(fmt.Sprintf("Request body must be at most %d bytes.", tooLargeErr.Limit))
	case strings.HasPrefix(err.Error(), "json: unknown field "):
		field := strings.Trim(strings.TrimPrefix(err.Error(), "json: unknown field "), `"`)
		return apperr.Validation("Some fields are invalid.", apperr.FieldError{
			Field:   field,
			Message: "is not an accepted field",
		})
	default:
		return apperr.Validation("Request body could not be read.")
	}
}

func describeKind(t reflect.Type) string {
	switch t.Kind() {
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64,
		reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64:
		return "an integer"
	case reflect.String:
		return "a string"
	case reflect.Bool:
		return "true or false"
	case reflect.Slice, reflect.Array:
		return "a list"
	default:
		return "an object"
	}
}

func intQueryParam(query url.Values, name string, fallback int, fields *[]apperr.FieldError) int {
	raw := query.Get(name)
	if raw == "" {
		return fallback
	}
	value, err := strconv.Atoi(raw)
	if err != nil {
		*fields = append(*fields, apperr.FieldError{Field: name, Message: "must be an integer"})
		return fallback
	}
	return value
}
