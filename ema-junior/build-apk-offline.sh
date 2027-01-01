#!/usr/bin/env bash
# Build the EMA Junior APK WITHOUT Gradle/network, using only JDK 17 +
# Android SDK build-tools (aapt2, d8, zipalign, apksigner).
#
# Why: in restricted/sandboxed environments Java processes may not be
# allowed direct TCP, so Gradle cannot download the Android Gradle Plugin.
# This module has zero third-party dependencies, so the APK can be built
# fully offline. The canonical build remains build-apk.sh (Gradle).
#
# Output: ~/workspace/ema-junior.apk (debug-signed, installable for testing)
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
MODULE_DIR="$REPO_DIR/ema-junior"
TOOLCHAIN="$HOME/workspace/.toolchains/android"

if [ -z "${JAVA_HOME:-}" ] && [ -d "$TOOLCHAIN/jdk" ]; then
  export JAVA_HOME="$TOOLCHAIN/jdk"
fi
if [ -z "${ANDROID_HOME:-}" ] && [ -d "$TOOLCHAIN/sdk" ]; then
  export ANDROID_HOME="$TOOLCHAIN/sdk"
fi
export PATH="${JAVA_HOME:+$JAVA_HOME/bin:}$PATH"

BUILD_TOOLS="$ANDROID_HOME/build-tools/35.0.0"
ANDROID_JAR="$ANDROID_HOME/platforms/android-35/android.jar"
for f in "$BUILD_TOOLS/aapt2" "$BUILD_TOOLS/d8" "$BUILD_TOOLS/zipalign" \
         "$BUILD_TOOLS/apksigner" "$ANDROID_JAR"; do
  [ -e "$f" ] || { echo "ERROR: missing $f (install Android SDK platform 35 + build-tools 35.0.0)"; exit 1; }
done
command -v java >/dev/null || { echo "ERROR: JDK 17 not found (set JAVA_HOME)"; exit 1; }

WORK="$MODULE_DIR/build/manual"
rm -rf "$WORK"
mkdir -p "$WORK/assets/city/world" "$WORK/gen" "$WORK/classes" "$WORK/dex"

# 1. Stage the city (read-only copy; test helpers *.mjs are not shipped).
cp -a "$REPO_DIR/website/city/world/." "$WORK/assets/city/world/"
find "$WORK/assets" -name '*.mjs' -delete
test -s "$WORK/assets/city/world/index.html"

# 2. Compile + link resources, manifest and assets into an unsigned APK.
#    aapt2 needs the package attribute that Gradle normally injects from
#    the namespace, so link against a temp manifest copy with it added.
sed 's|<manifest |<manifest package="com.naeem.ai.junior" |' \
  "$MODULE_DIR/src/main/AndroidManifest.xml" > "$WORK/AndroidManifest.xml"
"$BUILD_TOOLS/aapt2" compile --dir "$MODULE_DIR/src/main/res" -o "$WORK/res.zip"
"$BUILD_TOOLS/aapt2" link \
  -o "$WORK/unsigned.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$WORK/AndroidManifest.xml" \
  -A "$WORK/assets" \
  --java "$WORK/gen" \
  --min-sdk-version 26 \
  --target-sdk-version 35 \
  --version-code 1 \
  --version-name 1.0 \
  "$WORK/res.zip"

# 3. Compile the Java shell and dex it.
find "$MODULE_DIR/src/main/java" "$WORK/gen" -name '*.java' > "$WORK/sources.txt"
javac -encoding UTF-8 -source 17 -target 17 -cp "$ANDROID_JAR" -d "$WORK/classes" @"$WORK/sources.txt"
"$BUILD_TOOLS/d8" --lib "$ANDROID_JAR" --min-api 26 --output "$WORK/dex" \
  $(find "$WORK/classes" -name '*.class')
test -s "$WORK/dex/classes.dex"

# 4. Add dex, align, sign with the standard Android debug key.
(cd "$WORK/dex" && zip -q "$WORK/unsigned.apk" classes.dex)
"$BUILD_TOOLS/zipalign" -f -p 4 "$WORK/unsigned.apk" "$WORK/aligned.apk"

KEYSTORE="${EMA_JUNIOR_DEBUG_KEYSTORE:-$TOOLCHAIN/debug.keystore}"
if [ ! -f "$KEYSTORE" ]; then
  mkdir -p "$(dirname "$KEYSTORE")"
  keytool -genkeypair -keystore "$KEYSTORE" -storepass android \
    -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 \
    -validity 10000 -dname "CN=Android Debug,O=Android,C=US" >/dev/null 2>&1
fi

OUT="$HOME/workspace/ema-junior.apk"
"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" --ks-pass pass:android --key-pass pass:android \
  --ks-key-alias androiddebugkey \
  --out "$OUT" "$WORK/aligned.apk"

"$BUILD_TOOLS/apksigner" verify --verbose "$OUT" | head -n 5
echo "APK ready: $OUT ($(stat -c%s "$OUT") bytes)"
