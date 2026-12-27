#!/usr/bin/env bash
# Run from the repository root on macOS, with a recent Xcode and XcodeGen.
set -euo pipefail
version="$(node -p "require('./package.json').version")"
export DO_NOT_TRACK=1
mkdir -p build/ios-evidence build/iphone
npm run build
mkdir -p ios/Rokada/Web
rsync -a --delete dist/ ios/Rokada/Web/
(cd ios && xcodegen generate)
if [[ "${1:-build}" == "prepare" ]]; then exit 0; fi

declare -a base=(-project ios/Rokada.xcodeproj -scheme Rokada)
echo "Selecting an available iPhone"
xcrun simctl list devices available -j > build/devices.json
udid="$(python3 - <<'PY'
import json, re
devices = json.load(open('build/devices.json'))['devices']
phones = []
for runtime, entries in devices.items():
    if '.iOS-' not in runtime:
        continue
    version = tuple(map(int, re.findall(r'\d+',runtime.split('.iOS-')[1])))
    for item in entries:
        name = item['name']
        if name.startswith('iPhone') and item['isAvailable']:
            phones.append((version, name in ('iPhone 17','iPhone 16','iPhone 15'), 'Pro' in name, name, item['udid']))
if not phones:
    raise RuntimeError('No iPhone simulator runtime installed')
print(max(phones)[-1])
PY
)"
xcrun simctl list devices | grep "$udid"
xcrun simctl bootstatus "$udid" -b >build/ios-evidence/boot.log 2>&1 &
bootpid=$!
xcodebuild "${base[@]}" -configuration Debug -destination "id=$udid" \
  -derivedDataPath build/ios-sim build | tee build/ios-evidence/build-debug.log | tail -25
wait "$bootpid"
python3 scripts/ios-smoke.py "$udid"
xcodebuild "${base[@]}" -configuration Release -destination 'generic/platform=iOS' \
  -derivedDataPath build/ios-device CODE_SIGNING_ALLOWED=NO build \
  | tee build/ios-evidence/build-ios.log | tail -12
xcodebuild "${base[@]}" -configuration Release -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath build/ios-sim build | tee build/ios-evidence/build-simulator.log | tail -12

name="rokada-$version"
device="build/ios-device/Build/Products/Release-iphoneos/Rokada.app"
sim="build/ios-sim/Build/Products/Release-iphonesimulator/Rokada.app"
test -f "$device/Web/index.html"
test -f "$device/Web/engine/stockfish-19-lite-single.wasm"
plutil -lint "$device/Info.plist"
test "$(plutil -extract CFBundleShortVersionString raw "$device/Info.plist")" = "$version"
lipo -archs "$device/Rokada" | grep -qw arm64
lipo -archs "$sim/Rokada"
mkdir -p build/Payload
ditto "$device" build/Payload/Rokada.app
ditto -c -k --keepParent build/Payload "build/iphone/$name-unsigned.ipa"
ditto -c -k --keepParent "$sim" "build/iphone/$name-simulator.zip"
ditto -c -k --keepParent ios "build/iphone/$name-xcode.zip"
(cd build/iphone && shasum -a 256 *.zip *.ipa > SHA256SUMS.txt && cat SHA256SUMS.txt)
