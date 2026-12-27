// Literactiva's launcher embeds the entire release. Only static application
// resources are served. Projects and file picker handles never go over HTTP.
package main

import (
	"bytes"
	"embed"
	"fmt"
	"io/fs"
	"mime"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"time"
)

//go:embed dist
var distribution embed.FS

// Keep the same origin between releases. IndexedDB is scoped to this origin.
const address = "127.0.0.1:46971"

func assets() http.Handler {
	root, err := fs.Sub(distribution, "dist")
	if err != nil {
		panic(err)
	}
	index, err := fs.ReadFile(root, "index.html")
	if err != nil {
		panic(err)
	}
	index = bytes.Replace(index, []byte("</head>"), []byte(`<meta name="literactiva-desktop" content="true"></head>`), 1)
	files := http.FileServer(http.FS(root))
	for ext, kind := range map[string]string{
		".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
		".wasm": "application/wasm", ".svg": "image/svg+xml", ".ttf": "font/ttf",
	} {
		_ = mime.AddExtensionType(ext, kind)
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != address || (r.Method != "GET" && r.Method != "HEAD") {
			http.Error(w, "Forbidden", http.StatusForbidden)
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")
		if r.URL.Path == "/" || r.URL.Path == "/index.html" {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			http.ServeContent(w, r, "index.html", time.Time{}, bytes.NewReader(index))
			return
		}
		files.ServeHTTP(w, r)
	})
}

func browser() string {
	if runtime.GOOS == "windows" {
		for _, name := range []string{"Microsoft/Edge/Application/msedge.exe", "Google/Chrome/Application/chrome.exe"} {
			for _, key := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
				if dir := os.Getenv(key); dir != "" {
					path := filepath.Join(dir, filepath.FromSlash(name))
					if info, err := os.Stat(path); err == nil && !info.IsDir() {
						return path
					}
				}
			}
		}
	} else {
		for _, name := range []string{"chromium", "chromium-browser", "google-chrome", "google-chrome-stable", "microsoft-edge"} {
			if path, err := exec.LookPath(name); err == nil {
				return path
			}
		}
	}
	return ""
}

func run() error {
	test := len(os.Args) == 2 && os.Args[1] == "--serve"
	bin := browser()
	if bin == "" && !test {
		return fmt.Errorf("Para abrir Literactiva Studio necesitas Edge, Chrome o Chromium.")
	}
	listener, err := net.Listen("tcp4", address)
	if err != nil {
		return fmt.Errorf("Literactiva Studio ya está abierta o el puerto local 46971 está ocupado.")
	}
	defer listener.Close()
	server := &http.Server{Handler: assets(), ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 30 * time.Second}
	if test {
		return server.Serve(listener)
	}
	folder, err := os.UserConfigDir()
	if runtime.GOOS == "windows" {
		folder, err = os.UserCacheDir()
	}
	if err != nil {
		return err
	}
	profile := filepath.Join(folder, "LiteractivaStudio", "Profile")
	if err = os.MkdirAll(profile, 0700); err != nil {
		return err
	}
	go server.Serve(listener)
	defer server.Close()
	// A dedicated profile keeps the app separate from normal browser windows.
	app := exec.Command(bin, "--user-data-dir="+profile, "--no-first-run", "--no-default-browser-check",
		"--disable-background-mode", "--app=http://"+address+"/", "--class=LiteractivaStudio")
	if err := app.Run(); err != nil {
		return fmt.Errorf("El navegador no pudo abrir la ventana de Literactiva Studio. %v", err)
	}
	return nil
}

func main() {
	if err := run(); err != nil {
		showError(err.Error())
		os.Exit(1)
	}
}
