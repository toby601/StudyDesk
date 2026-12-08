#!/bin/bash
# Local only. No GitHub upload or update feed.
set -euo pipefail
cd "$(dirname "$0")/../.."
mode=${1:---check}
[[ "$mode" == --check || "$mode" == --build ]] || exit 2
[[ "$(uname -s)" == Darwin && -z "${CI:-}" ]] || { echo 'Use a local Mac.' >&2; exit 2; }
team=${STUDYDESK_TEAM_ID:?Set your Apple Team ID}
cert=${STUDYDESK_CERT_SHA1:?Set your Developer ID Application fingerprint}
profile=${STUDYDESK_NOTARY_PROFILE:?Set your notarytool Keychain profile}
[[ "$team" =~ ^[A-Z0-9]{10}$ && "$cert" =~ ^[A-F0-9]{40}$ ]] || exit 3
security find-identity -v -p codesigning | grep -E "^[[:space:]]*[0-9]+\\) $cert \"Developer ID Application: .+ \\($team\\)\"$" >/dev/null || {
  echo 'No matching Developer ID Application and private key.' >&2; exit 4;
}
xcrun notarytool history --keychain-profile "$profile" >/dev/null
echo 'Developer ID and notary profile available.'
[[ "$mode" == --build ]] || exit 0
arch=$(node -p process.arch)
case "$(uname -m):$arch" in arm64:arm64|x86_64:x64) ;; *) exit 5 ;; esac
unset APPLE_ID APPLE_APP_SPECIFIC_PASSWORD APPLE_API_KEY APPLE_API_KEY_ID APPLE_API_ISSUER APPLE_KEYCHAIN CSC_LINK CSC_NAME CSC_KEY_PASSWORD CSC_KEYCHAIN
export APPLE_KEYCHAIN_PROFILE="$profile"
stage=$(mktemp -d)
echo "Working directory: $stage"
git archive --format=zip -o "$stage/StudyDesk-source.zip" HEAD
cd "$stage"
ditto -x -k StudyDesk-source.zip .
npm ci --no-audit --no-fund
npm run build
(cd native/tsnet && CGO_ENABLED=0 go build -mod=readonly -trimpath -ldflags="-s -w -buildid=" -o bin/aula-tsnet .)
mkdir -p build/StudyDesk.iconset
for size in 16 32 128 256 512; do
  sips -z "$size" "$size" resources/icon.png --out "build/StudyDesk.iconset/icon_${size}x${size}.png" >/dev/null
  sips -z "$((size*2))" "$((size*2))" resources/icon.png --out "build/StudyDesk.iconset/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns build/StudyDesk.iconset
plutil -convert xml1 build/entitlements.mac.plist
cp docs/MAC-SIGNED.txt docs/MAC.txt
npm exec --yes --package=electron-builder@26.18.0 -- electron-builder --mac dmg --"$arch" --publish never "-c.mac.identity=$cert" -c.mac.notarize=true
dmg="release/StudyDesk-$(tr -d '\r\n' < VERSION)-mac-$arch.dmg"
test -f "$dmg"
mkdir mount
verify_app() {
  hdiutil attach -readonly -nobrowse -mountpoint "$stage/mount" "$dmg"
  trap 'hdiutil detach "$stage/mount"' EXIT
  app="$stage/mount/StudyDesk.app"
  test "$(readlink "$stage/mount/Applications")" = /Applications
  test -x "$app/Contents/Resources/bin/aula-tsnet"
  codesign --verify --deep --strict "$app"
  codesign -dv --verbose=4 "$app" 2>&1 | grep -Fx "TeamIdentifier=$team"
  xcrun stapler validate "$app"
  spctl --assess --type execute --verbose "$app"
  hdiutil detach "$stage/mount"
  trap - EXIT
}
verify_app
codesign --sign "$cert" --timestamp "$dmg"
xcrun notarytool submit "$dmg" --keychain-profile "$profile" --wait --output-format json > submission.json
node -e 'if(require("./submission.json").status!=="Accepted")process.exit(1)'
xcrun stapler staple "$dmg"
xcrun stapler validate "$dmg"
codesign --verify --strict "$dmg"
spctl --assess --type open --context context:primary-signature --verbose "$dmg"
hdiutil verify "$dmg"
verify_app
mkdir verified
cp "$dmg" verified/
cd verified
shasum -a 256 "$(basename "$dmg")" > "$(basename "$dmg").sha256"
echo "Verified: $PWD"
