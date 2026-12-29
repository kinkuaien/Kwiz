#!/usr/bin/env bash
# Build both variants with the Android SDK and JDK. No Gradle plugins or remote signing.
set -euo pipefail
cd "$(dirname "$0")/.."
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}}"
tools="$sdk/build-tools/36.0.0"
platform="$sdk/platforms/android-36/android.jar"
if [[ ! -x "$tools/aapt2" || ! -f "$platform" ]]; then
    echo "需要 Android SDK Platform 36 和 Build Tools 36.0.0，请设置 ANDROID_HOME。" >&2
    exit 1
fi
if [[ -n "${JAVA_HOME:-}" ]];then export PATH="$JAVA_HOME/bin:$PATH"; fi
for cmd in java javac keytool jar node zip openssl; do command -v "$cmd" >/dev/null; done
keys="${KWIZ_SIGNING_DIR:-$HOME/.android/kwiz-public-signing}"
case "${1:-}" in
    --init-key)
        # Refuse to replace even a partially restored signing directory.
        if [[ -e "$keys" || -L "$keys" ]];then echo "签名目录已存在，不会覆盖。" >&2;exit 1;fi
        (
            umask 077
            mkdir -p "$keys"
            openssl rand -hex 32 >"$keys/password"
            keytool -genkeypair -alias kwiz -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=Kwiz" \
                -keystore "$keys/release.p12" -storetype PKCS12 -storepass:file "$keys/password"
        )
        ;;
    '') ;;
    *) echo '用法  bash android/build.sh [--init-key]' >&2; exit 1;;
esac
if [[ ! -f "$keys/release.p12" || ! -f "$keys/password" ]]; then
    echo '未找到原签名材料。已有版本请恢复原签名目录，仅首次创建独立应用时使用 --init-key。' >&2
    exit 1
fi
version=$(node -e 'process.stdout.write(require("node:fs").readFileSync("index.html","utf8").match(/name="application-name" content="Kwiz (\d+\.\d+\.\d+)"/)[1])')
code=$(sed -n 's|.*<key>CFBundleVersion</key><string>\([0-9]*\)</string>.*|\1|p' ios/build.sh)
[[ "$code" =~ ^[0-9]+$ ]]
node scripts/portable.cjs
tmp=$(mktemp -d "${TMPDIR:-/tmp}/kwiz-apk.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp"/{classes,dex,assets}
sed 's/data-host="local"/data-host="android"/' dist/Kwiz.html >"$tmp/assets/Kwiz.html"
cp android/bridge.js "$tmp/assets/bridge.js"
sed "s/@VERSION@/$version/g" android/src/app/kwiz/personal/MainActivity.java >"$tmp/MainActivity.java"
javac -Xlint:-options -encoding UTF-8 -source 8 -target 8 -g:none -bootclasspath "$platform" \
    -classpath "$tools/core-lambda-stubs.jar" -d "$tmp/classes" "$tmp/MainActivity.java"
jar cf "$tmp/classes.jar" -C "$tmp/classes" .
"$tools/d8" --release --min-api 26 --lib "$platform" --output "$tmp/dex" "$tmp/classes.jar"
function package_android() {
    local name="$1" package="$2" dir="$tmp/$2" release="dist/$1 $version"
    local apk="$release/$name $version.apk"
    mkdir -p "$dir" "$release"
    cp -R android/res "$dir/res"
    mkdir -p "$dir/res/drawable-nodpi"
    cp assets/kwiz.png "$dir/res/drawable-nodpi/kwiz.png"
    sed "s|>Kwiz</string>|>$name</string>|" android/res/values/kwiz.xml > "$dir/res/values/kwiz.xml"
    sed "s/package=\"app.kwiz.personal\"/package=\"$package\"/" android/AndroidManifest.xml >"$dir/AndroidManifest.xml"
    "$tools/aapt2" compile --dir "$dir/res" -o "$dir/res.zip"
    "$tools/aapt2" link -o "$dir/app.apk" -I "$platform" --manifest "$dir/AndroidManifest.xml" \
        --min-sdk-version 26 --target-sdk-version 36 --version-code "$code" --version-name "$version" \
        -A "$tmp/assets" "$dir/res.zip"
    zip -qj "$dir/app.apk" "$tmp/dex/classes.dex"
    "$tools/zipalign" -f -p 4 "$dir/app.apk" "$dir/aligned.apk"
    "$tools/apksigner" sign --ks "$keys/release.p12" --ks-key-alias kwiz --ks-pass "file:$keys/password" \
        --v4-signing-enabled false --out "$dir/signed.apk" "$dir/aligned.apk"
    "$tools/apksigner" verify --min-sdk-version 26 "$dir/signed.apk"
    "$tools/zipalign" -c 4 "$dir/signed.apk"
    cp "$dir/signed.apk" "$apk"
    echo "$apk ($(wc -c <"$apk"|tr -d ' ') bytes)"
}
package_android "Kwiz" app.kwiz.community
package_android "Kwiz HD" app.kwiz.community.hd
