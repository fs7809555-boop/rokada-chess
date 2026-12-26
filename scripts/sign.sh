#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ROKADA_KEYSTORE:?ROKADA_KEYSTORE must point to a local PKCS12 keystore}"
: "${ROKADA_PASSWORD:?ROKADA_PASSWORD is missing}"
TOOLS="${ANDROID_HOME:-${ANDROID_SDK_ROOT:?Set ANDROID_HOME}}/build-tools/36.0.0"
APK="build/rokada-$(node -p "require('./package.json').version").apk"
mkdir -p build
"$TOOLS/apksigner" sign --ks "$ROKADA_KEYSTORE" --ks-key-alias rokada \
  --ks-pass env:ROKADA_PASSWORD --key-pass env:ROKADA_PASSWORD \
  --v4-signing-enabled false --out "$APK" "${1:-build/rokada-unsigned.apk}"
"$TOOLS/apksigner" verify --verbose --print-certs "$APK"
"$TOOLS/zipalign" -c -p 4 "$APK"
sha256sum "$APK"
