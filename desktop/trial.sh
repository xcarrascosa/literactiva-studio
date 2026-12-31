#!/bin/sh
# Build portable previews that cannot open the installed version's library.
set -eu
cd "$(dirname "$0")/.."
dest="$PWD/desktop/release/trial"
mkdir -p "$dest"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
node_modules/.bin/vite build --mode trial --outDir "$work/dist"
cp desktop/*.go desktop/go.mod "$work/"
cat LICENSE public/fonts/print/LICENSE.txt "$(go env GOROOT)/LICENSE" > "$dest/Avisos.txt"
cd "$work"
export CGO_ENABLED=0
flags="-s -w -X main.address=127.0.0.1:46972 -X main.profileFolder=LiteractivaStudioTrial"
go test -ldflags="$flags" ./...
GOOS=windows GOARCH=amd64 go build -buildvcs=false -trimpath -ldflags="$flags -H=windowsgui" -o "$dest/Literactiva-Prueba.exe" .
GOOS=linux GOARCH=amd64 go build -buildvcs=false -trimpath -ldflags="$flags" -o "$dest/literactiva-prueba" .
