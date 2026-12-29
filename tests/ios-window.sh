#!/usr/bin/env bash
# Run solely on a dedicated QA simulator. Never install over an existing Kwiz.
set -euo pipefail
cd "$(dirname "$0")/.."
model="${1:-pad}"
case "$model" in
    pad) device="iPad-Air-11-inch-M3";;
    phone) device="iPhone-17-Pro";;
    *) echo "Usage: bash tests/ios-window.sh [pad|phone]" >&2; exit 2;;
esac
tmp=$(mktemp -d "${TMPDIR:-/tmp}/kwiz-UI.XXXXXX")
created=""
function cleanup_kwiz_window_test() {
    if [[ -n "$created" ]]; then
        xcrun simctl shutdown "$created" >/dev/null 2>&1 || true
        xcrun simctl delete "$created" || true
    fi
    rm -rf "$tmp"
}
trap cleanup_kwiz_window_test EXIT
if [[ -n "${KWIZ_QA_UDID:-}" ]]; then
    id="$KWIZ_QA_UDID"
    # Only allow already booted, explicitly named test devices of the expected type.
    xcrun simctl list devices --json | node -e '
        const list=Object.values(JSON.parse(require("node:fs").readFileSync(0)).devices).flat()
        const d=list.find(d=>d.udid===process.argv[1])
        if(!d||d.state!=="Booted"||!/^Kwiz [0-9.]+ (pad|phone) QA$/.test(d.name)||
           !d.deviceTypeIdentifier.endsWith("."+process.argv[2]))throw Error("Use a dedicated Kwiz QA simulator")
    ' "$id" "$device"
else
    version=$(node -p 'require("node:fs").readFileSync("index.html","utf8").match(/application-name" content="Kwiz (\d+\.\d+\.\d+)"/)[1]')
    created=$(xcrun simctl create "Kwiz $version $model QA" "com.apple.CoreSimulator.SimDeviceType.$device" "${KWIZ_QA_RUNTIME:-com.apple.CoreSimulator.SimRuntime.iOS-27-2}")
    id="$created"
    xcrun simctl boot "$id"
    xcrun simctl bootstatus "$id"
fi
echo "Kwiz $model QA $id"
test -s dist/Kwiz.html || node scripts/portable.cjs
mkdir -p "$tmp"/{assets,dist,ios}
cp index.html "$tmp/"
cp assets/kwiz.png "$tmp/assets/"
cp dist/Kwiz.html "$tmp/dist/"
cp ios/GlassNavigation.swift ios/bridge.js "$tmp/ios/"
# Use the ordinary build recipe with a different simulator-only identifier.
sed -e 's/^node scripts\/portable.cjs$/:/' -e 's/app\.kwiz\.community/app.kwiz.qa.window/g' ios/build.sh >"$tmp/ios/build.sh"
sed -E 's|let cloud = URL\(string:"https://[^"]+"\)!|let cloud = URL(string:"https://127.0.0.1:1/")!|' ios/Kwiz.swift >"$tmp/ios/Kwiz.swift"
grep -Fq 'https://127.0.0.1:1/' "$tmp/ios/Kwiz.swift"
grep -Fq 'app.kwiz.qa.window' "$tmp/ios/build.sh"
cp -R tests/ios-window "$tmp/checks"
cd "$tmp"
bash ios/build.sh "$id"
xcodebuild -project checks/CheckKwiz.xcodeproj -scheme CheckKwiz \
    -derivedDataPath "$tmp/Derived" -destination "platform=iOS Simulator,id=$id" \
    -parallel-testing-enabled NO -disableAutomaticPackageResolution -jobs 2 test
