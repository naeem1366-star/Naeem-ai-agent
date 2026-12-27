#!/bin/sh
# Android SDK command-line build; no Android Studio project or secret in source.
set -eu
cd "$(dirname "$0")"
: "${ANDROID_HOME:?set ANDROID_HOME}"
: "${BUILD_TOOLS:=35.0.0}"
: "${ANDROID_PLATFORM:=35}"
A=$ANDROID_HOME/build-tools/$BUILD_TOOLS
P=$ANDROID_HOME/platforms/android-$ANDROID_PLATFORM/android.jar
mkdir -p out/classes out/dex
"$A/aapt2" compile --dir res -o out/resources.zip
"$A/aapt2" link --manifest AndroidManifest.xml -I "$P" -o out/unsigned.apk out/resources.zip
javac -encoding UTF-8 -source 8 -target 8 -cp "$P" -d out/classes Demo.java
"$A/d8" --min-api 26 --lib "$P" --output out/dex out/classes/dev/imajunior/economy/sandbox/*.class
(cd out/dex && zip -q ../unsigned.apk classes.dex)
"$A/zipalign" -f 4 out/unsigned.apk out/aligned.apk
if [ ! -f out/debug.p12 ]; then
 keytool -genkeypair -keystore out/debug.p12 -alias pilot -storetype PKCS12 -keyalg RSA -keysize 2048 -validity 3650 -dname 'CN=Ima Junior Test,O=Ima Dev'
fi
"$A/apksigner" sign --ks out/debug.p12 --out out/ima-test.apk out/aligned.apk
"$A/apksigner" verify --verbose out/ima-test.apk
