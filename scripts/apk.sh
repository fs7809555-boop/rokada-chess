#!/usr/bin/env bash
# Build with the standard Android SDK, without an extra Gradle dependency.
set -euo pipefail
cd "$(dirname "$0")/.."
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:?Set ANDROID_HOME or ANDROID_SDK_ROOT}}"
TOOLS="$SDK/build-tools/36.0.0"
PLATFORM="$SDK/platforms/android-36/android.jar"
VERSION=$(node -p "require('./package.json').version")
CODE=$(node -p "require('./package.json').version.split('.').reduce((n,v) => n*100+Number(v), 0)")
OUT="$PWD/build"
rm -rf "$OUT/classes" "$OUT/dex" "$OUT/res.zip" "$OUT/raw.apk"
mkdir -p "$OUT/classes" "$OUT/dex"
"$TOOLS/aapt2" compile --dir android/res -o "$OUT/res.zip"
"$TOOLS/aapt2" link -I "$PLATFORM" --manifest android/AndroidManifest.xml \
  --version-code "$CODE" --version-name "$VERSION" --min-sdk-version 26 --target-sdk-version 36 \
  -A dist -o "$OUT/raw.apk" "$OUT/res.zip"
javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options -bootclasspath "$PLATFORM:$TOOLS/core-lambda-stubs.jar" \
  -d "$OUT/classes" android/src/*.java
"$TOOLS/d8" --release --min-api 26 --lib "$PLATFORM" --output "$OUT/dex" "$OUT"/classes/dev/rokada/chess/*.class
(cd "$OUT/dex" && zip -q -X "$OUT/raw.apk" classes.dex)
"$TOOLS/zipalign" -f -p 4 "$OUT/raw.apk" "$OUT/rokada-unsigned.apk"
"$TOOLS/zipalign" -c -p 4 "$OUT/rokada-unsigned.apk"
"$TOOLS/aapt" dump badging "$OUT/rokada-unsigned.apk" | grep -E '^(package|sdkVersion|targetSdkVersion|launchable-activity|uses-permission):'
if [ -n "${ROKADA_KEYSTORE:-}" ]; then
  bash scripts/sign.sh "$OUT/rokada-unsigned.apk"
fi
