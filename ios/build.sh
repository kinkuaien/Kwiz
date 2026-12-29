#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
sdk=iphoneos
platform=iPhoneOS
target=arm64-apple-ios17.0
if [[ $# -gt 0 ]]; then sdk=iphonesimulator; platform=iPhoneSimulator; target=$target-simulator; fi
app="$tmp/Payload/Kwiz.app"
mkdir -p "$app"
node scripts/portable.cjs
src=dist/Kwiz.html
version=$(node -e 'process.stdout.write(require("node:fs").readFileSync("index.html","utf8").match(/name="application-name" content="Kwiz (\d+\.\d+\.\d+)"/)[1])')
release="dist/Kwiz $version"
ipa="$release/Kwiz $version.ipa"
if [[ ${BIO:-0} == 1 ]]; then
  node scripts/bio.cjs
  src=dist/Bio/Kwiz.html
  ipa=dist/Kwiz-Bio-unsigned.ipa
  cp -R dist/Bio/pages "$app/"
fi
sed 's/data-host="local"/data-host="ios"/' "$src" > "$app/Kwiz.html"
cp ios/bridge.js "$app/"
cp assets/kwiz.png "$app/KwizMark.png"
xcrun --sdk "$sdk" swiftc -sdk "$(xcrun --sdk "$sdk" --show-sdk-path)" -target "$target" -parse-as-library -O ios/Kwiz.swift ios/GlassNavigation.swift -o "$app/Kwiz"
icons="$tmp/Assets.xcassets/AppIcon.appiconset"
mkdir -p "$icons"
cp assets/kwiz.png "$icons/Icon.png"
echo '{"images":[{"filename":"Icon.png","idiom":"universal","platform":"ios","size":"1024x1024"}],"info":{"author":"xcode","version":1}}' > "$icons/Contents.json"
xcrun actool "$tmp/Assets.xcassets" --compile "$app" --platform "$sdk" --minimum-deployment-target 17.0 --target-device iphone --target-device ipad --app-icon AppIcon --output-partial-info-plist "$tmp/icons.plist"
cat >"$app/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>app.kwiz.community</string>
<key>CFBundleName</key><string>Kwiz</string>
<key>CFBundleExecutable</key><string>Kwiz</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>16</string>
<key>CFBundleShortVersionString</key><string>$version</string>
<key>CFBundleDevelopmentRegion</key><string>zh_CN</string>
<key>CFBundleSupportedPlatforms</key><array><string>$platform</string></array>
<key>MinimumOSVersion</key><string>17.0</string>
<key>UIDeviceFamily</key><array><integer>1</integer><integer>2</integer></array>
<key>UISupportedInterfaceOrientations</key><array>
<string>UIInterfaceOrientationPortrait</string>
<string>UIInterfaceOrientationLandscapeLeft</string>
<string>UIInterfaceOrientationLandscapeRight</string>
</array>
<key>UISupportedInterfaceOrientations~ipad</key><array>
<string>UIInterfaceOrientationPortrait</string>
<string>UIInterfaceOrientationPortraitUpsideDown</string>
<string>UIInterfaceOrientationLandscapeLeft</string>
<string>UIInterfaceOrientationLandscapeRight</string>
</array>
<key>UILaunchScreen</key><dict/>
<key>NSCameraUsageDescription</key><string>拍摄照片作为本地题图。</string>
<key>NSPhotoLibraryUsageDescription</key><string>选择照片作为本地题图。</string>
</dict></plist>
PLIST
/usr/libexec/PlistBuddy -c "Merge $tmp/icons.plist" "$app/Info.plist"
if [[ $sdk == iphonesimulator ]]; then
  codesign --force -s - "$app"
  xcrun simctl install "$1" "$app"
  xcrun simctl launch "$1" app.kwiz.community
else
  if codesign -d "$app/Kwiz" 2>/dev/null; then codesign --remove-signature "$app/Kwiz"; fi
  (cd "$tmp"; zip -qr Kwiz.ipa Payload)
  if [[ ${BIO:-0} != 1 ]]; then
    mkdir -p "$release"
    cp "$src" "$release/Kwiz $version.html"
  fi
  mv "$tmp/Kwiz.ipa" "$ipa"
  echo "$ipa"
fi
