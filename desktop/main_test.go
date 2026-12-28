package main

import (
	"context"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestAssets(t *testing.T) {
	handler := assets(&windows{})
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

func TestWindowLifetime(t *testing.T) {
	v := &windows{}
	h := assets(v)
	req := httptest.NewRequest("GET", "http://"+address+"/_window", nil)
	denied := httptest.NewRecorder()
	h.ServeHTTP(denied, req)
	if denied.Code != 403 {
		t.Fatal("expected same-origin restriction")
	}
	ctx, cancel := context.WithCancel(req.Context())
	defer cancel()
	req.Header.Set("Sec-Fetch-Site", "same-origin")
	done := make(chan struct{})
	go func() {
		defer close(done)
		h.ServeHTTP(httptest.NewRecorder(), req.WithContext(ctx))
	}()
	future := time.Now().Add(time.Hour)
	limit := time.Now().Add(time.Second)
	for v.expired(future) {
		if time.Now().After(limit) {
			t.Fatal("window not registered")
		}
		time.Sleep(time.Millisecond)
	}
	cancel()
	<-done
	if v.expired(time.Now()) || !v.expired(future) {
		t.Fatal("missing reload grace period or shutdown")
	}
}
