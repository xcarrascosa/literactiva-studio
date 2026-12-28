#!/bin/sh
# Build from the repository root on Linux after npm ci.
set -eu
umask 022
cd "$(dirname "$0")/.."
version=$(node -p "require('./package.json').version")
if [ "${SKIP_WEB:-0}" != 1 ]; then npm run build; fi
cd desktop
mkdir -p release
# Refresh embedded assets without mixing hashed bundles from older builds.
node -e 'const fs=require("node:fs");fs.rmSync("dist",{recursive:true,force:true});fs.cpSync("../dist","dist",{recursive:true})'
cat ../LICENSE ../public/fonts/print/LICENSE.txt "$(go env GOROOT)/LICENSE" >release/Avisos.txt
export CGO_ENABLED=0
go test ./...
GOOS=windows GOARCH=amd64 go build -trimpath -ldflags="-s -w -H=windowsgui" -o release/Literactiva.exe .
makensis -V2 "-DVERSION=$version" windows.nsi
pkg=$(mktemp -d)
mkdir -p "$pkg/DEBIAN" "$pkg/usr/bin" "$pkg/usr/share/applications" "$pkg/usr/share/icons/hicolor/scalable/apps" "$pkg/usr/share/doc/literactiva-studio"
GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o "$pkg/usr/bin/literactiva-studio" .
cp ../public/literactiva.svg "$pkg/usr/share/icons/hicolor/scalable/apps/literactiva-studio.svg"
cp release/Avisos.txt "$pkg/usr/share/doc/literactiva-studio/copyright"
cat >"$pkg/DEBIAN/control" <<CONTROL
Package: literactiva-studio
Version: $version
Section: editors
Priority: optional
Architecture: amd64
Maintainer: Literactiva Studio <xcarrascosa@users.noreply.github.com>
Depends: chromium | chromium-browser | google-chrome-stable | microsoft-edge-stable
Recommends: libnotify-bin
Description: Editor local de librojuegos interactivos
 Crea aventuras y expórtalas a Word, EPUB, PDF y HTML.
CONTROL
cat >"$pkg/usr/share/applications/literactiva-studio.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Literactiva Studio
Exec=/usr/bin/literactiva-studio
Terminal=false
Icon=literactiva-studio
Categories=Office;WordProcessor;
DESKTOP
chmod -R u=rwX,go=rX "$pkg"
dpkg-deb --root-owner-group -Zxz --build "$pkg" "release/Literactiva-Studio-$version-Linux-amd64.deb"
cp "$pkg/usr/bin/literactiva-studio" release/literactiva-studio
