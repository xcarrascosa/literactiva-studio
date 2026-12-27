package main

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestAssets(t *testing.T) {
	handler := assets()
	for _, tc := range []struct {
		host, method, path string
		status             int
	}{
		{address, "GET", "/", 200}, {address, "GET", "/fonts/print/NotoSerif-Regular.ttf", 200},
		{"invalid.example", "GET", "/", 403}, {address, "POST", "/", 403}, {address, "GET", "/main.go", 404},
	} {
		rr := httptest.NewRecorder()
		handler.ServeHTTP(rr, httptest.NewRequest(tc.method, "http://"+tc.host+tc.path, nil))
		if rr.Code != tc.status {
			t.Fatalf("%s: %d", tc.path, rr.Code)
		}
		if tc.path == "/" && rr.Code == 200 && !strings.Contains(rr.Body.String(), "literactiva-desktop") {
			t.Fatal("missing desktop mode")
		}
	}
}
