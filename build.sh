#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
out="build/Harbor.app/Contents"
mkdir -p "$out/MacOS" "$out/Resources"
cp Web/{style.css,index.html,harbor.svg} "$out/Resources/"
node_modules/.bin/esbuild Web/app.js --bundle --target=safari17 --outfile="$out/Resources/bundle.js"
cat >"$out/Info.plist" <<'INFO'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Harbor</string>
<key>CFBundleDisplayName</key><string>Harbor</string>
<key>CFBundleExecutable</key><string>Harbor</string>
<key>CFBundleIdentifier</key><string>com.github.allthingssecurity.harbor</string>
<key>CFBundleVersion</key><string>1</string>
<key>CFBundleShortVersionString</key><string>1.0.0</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleIconFile</key><string>Harbor.icns</string>
<key>LSMinimumSystemVersion</key><string>14.0</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
INFO
if [[ -e Sources/Icon.swift ]]; then
  swift Sources/Icon.swift
  iconutil -c icns build/Harbor.iconset -o "$out/Resources/Harbor.icns"
fi
for arch in arm64 x86_64; do
  xcrun swiftc -target "$arch-apple-macosx14.0" -swift-version 5 -O -framework AppKit -framework WebKit Sources/main.swift -o "build/Harbor-$arch"
done
xcrun lipo -create build/Harbor-{arm64,x86_64} -output "$out/MacOS/Harbor"
strip -x "$out/MacOS/Harbor"
for package in @xterm/xterm @xterm/addon-fit lucide highlight.js marked dompurify; do
  echo "===== $package ====="
  cat "node_modules/$package/LICENSE"
  echo
done > "$out/Resources/ThirdPartyNotices.txt"
codesign --force --sign - build/Harbor.app
codesign --verify --strict build/Harbor.app
