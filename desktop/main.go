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
	"sync"
	"time"
)

//go:embed dist
var distribution embed.FS

// Keep the same origin between releases. IndexedDB is scoped to this origin.
var address = "127.0.0.1:46971"
var profileFolder = "LiteractivaStudio"

// Edge can hand the window to another process and immediately exit.
// Track live documents instead of the PID. Allow time for a page reload.
type windows struct {
	sync.Mutex
	count    int
	deadline time.Time
}

func (v *windows) expired(now time.Time) bool {
	v.Lock()
	defer v.Unlock()
	return v.count == 0 && !now.Before(v.deadline)
}

func (v *windows) connect(w http.ResponseWriter, r *http.Request) {
	if r.Method != "GET" || r.Header.Get("Sec-Fetch-Site") != "same-origin" {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}
	v.Lock()
	v.count++
	v.Unlock()
	defer func() {
		v.Lock()
		v.count--
		v.deadline = time.Now().Add(3 * time.Second)
		v.Unlock()
	}()
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-store")
	fmt.Fprint(w, "retry: 500\n: connected\n\n")
	w.(http.Flusher).Flush()
	<-r.Context().Done()
}

func assets(v *windows) http.Handler {
	root, err := fs.Sub(distribution, "dist")
	if err != nil {
		panic(err)
	}
	index, err := fs.ReadFile(root, "index.html")
	if err != nil {
		panic(err)
	}
	index = bytes.Replace(index, []byte("</head>"), []byte(`<meta name="literactiva-desktop" content="true"><script>window.literactivaSession=new EventSource("/_window")</script></head>`), 1)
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
		if r.URL.Path == "/_window" {
			v.connect(w, r)
			return
		}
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
	// A previous window may have just closed.
	for i := 0; err != nil && !test && i < 16; i++ {
		time.Sleep(250 * time.Millisecond)
		listener, err = net.Listen("tcp4", address)
	}
	if err != nil {
		return fmt.Errorf("Literactiva Studio ya está abierta o el puerto local %s está ocupado.", address)
	}
	defer listener.Close()
	initial := time.Now().Add(90 * time.Second)
	v := &windows{deadline: initial}
	server := &http.Server{Handler: assets(v), ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 30 * time.Second}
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
	profile := filepath.Join(folder, profileFolder, "Profile")
	if err = os.MkdirAll(profile, 0700); err != nil {
		return err
	}
	stopped := make(chan error, 1)
	go func() { stopped <- server.Serve(listener) }()
	defer server.Close()
	// A dedicated profile keeps the app separate from normal browser windows.
	app := exec.Command(bin, "--user-data-dir="+profile, "--no-first-run", "--no-default-browser-check",
		"--disable-background-mode", "--app=http://"+address+"/", "--class="+profileFolder)
	if err := app.Start(); err != nil {
		return fmt.Errorf("El navegador no pudo abrir la ventana de Literactiva Studio. %v", err)
	}
	go app.Wait()
	tick := time.NewTicker(250 * time.Millisecond)
	defer tick.Stop()
	for {
		select {
		case err := <-stopped:
			return err
		case now := <-tick.C:
			if v.expired(now) {
				v.Lock()
				neverOpened := v.deadline.Equal(initial)
				v.Unlock()
				if neverOpened {
					return fmt.Errorf("No se pudo conectar con la ventana de Literactiva. Cierra la ventana y vuelve a abrir el acceso directo.")
				}
				return nil
			}
		}
	}
}

func main() {
	if err := run(); err != nil {
		showError(err.Error())
		os.Exit(1)
	}
}
