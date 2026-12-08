#!/bin/bash
set -euo pipefail
arch="${1:?expected arm64 or x64}"
[[ "$(uname)" == Darwin && "$(node -p process.arch)" == "$arch" ]]
git archive --format=zip -o StudyDesk-source.zip HEAD
mkdir -p build/StudyDesk.iconset
for size in 16 32 128 256 512; do
  sips -z "$size" "$size" resources/icon.png --out "build/StudyDesk.iconset/icon_${size}x${size}.png" >/dev/null
  sips -z "$((size*2))" "$((size*2))" resources/icon.png --out "build/StudyDesk.iconset/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns build/StudyDesk.iconset
# Normalize XML line endings before codesign's strict AMFI parser reads entitlements.
plutil -convert xml1 -o build/preview-entitlements.plist build/entitlements.mac.plist
plutil -lint build/preview-entitlements.plist
# Keep signing policy in the production config. This override is for ad-hoc CI previews only.
tr -d '\r' < electron-builder.yml | sed -e 's/entitlements.mac.plist/preview-entitlements.plist/g' -e 's/forceCodeSigning: true/forceCodeSigning: false/' -e '/^mac:$/a\
  identity: "-"
' -e "s/\[universal\]/[$arch]/g" > mac-preview.yml
npm exec --yes --package=electron-builder@26.18.0 -- electron-builder --config mac-preview.yml --mac dir --"$arch" --publish never
app="$(find release -maxdepth 2 -name StudyDesk.app -print -quit)"
test -n "$app"
test -x "$app/Contents/Resources/bin/aula-tsnet"
codesign --verify --deep --strict --verbose=2 "$app"
profile="$(mktemp -d)"
export STUDYDESK_HOME="$profile/data" STUDYDESK_SYNC_CONFIG="$profile/config" AULA_NO_LOGIN_ITEM=1
"$app/Contents/MacOS/StudyDesk" > "$profile/startup.log" 2>&1 &
pid=$!
for n in {1..30}; do
  if [[ -d "$STUDYDESK_HOME/Packs/welcome-aula" ]]; then break; fi
  sleep 1
done
sleep 5
if ! kill -0 "$pid" || [[ ! -d "$STUDYDESK_HOME/Packs/welcome-aula" ]]; then tail -40 "$profile/startup.log"; exit 1; fi
kill "$pid"
wait "$pid" || true
mkdir "$profile/image"
ditto "$app" "$profile/image/StudyDesk.app"
ln -s /Applications "$profile/image/Applications"
dmg="release/StudyDesk-$(tr -d '\r\n' < VERSION)-mac-$arch.dmg"
hdiutil create -volname StudyDesk -srcfolder "$profile/image" -format UDZO "$dmg"
hdiutil verify "$dmg"
shasum -a 256 "$dmg" > "$dmg.sha256"
