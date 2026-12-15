#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
version=$(node -p "require('./package.json').version")
app=build/Harbor.app
name="Harbor-$version-macOS-universal.zip"
npm run build
"$app/Contents/MacOS/Harbor" --smoke
[[ "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$app/Contents/Info.plist")" == "$version" ]]
mkdir -p dist
ditto -c -k --norsrc --noextattr --noqtn --keepParent "$app" "dist/$name"
(cd dist && shasum -a 256 "$name" > SHA256SUMS)
verify=$(mktemp -d)
trap 'rm -rf "$verify"' EXIT
ditto -xk "dist/$name" "$verify"
codesign --verify --strict --deep "$verify/Harbor.app"
archs=$(lipo -archs "$verify/Harbor.app/Contents/MacOS/Harbor")
echo "Verified architectures $archs"
for arch in arm64 x86_64; do
  [[ " $archs " == *" $arch "* ]] || exit 1
done
cat dist/SHA256SUMS
