#!/usr/bin/env bash
# Build the EMA Junior debug APK and copy it to ~/workspace/ema-junior.apk
# Requires JDK 17 + Gradle 8.9 + Android SDK (platform 35, build-tools 35).
# Tools are taken from JAVA_HOME/ANDROID_HOME/PATH, or from the local
# toolchain in ~/workspace/.toolchains/android when present.
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
TOOLCHAIN="$HOME/workspace/.toolchains/android"

if [ -z "${JAVA_HOME:-}" ] && [ -d "$TOOLCHAIN/jdk" ]; then
  export JAVA_HOME="$TOOLCHAIN/jdk"
fi
if [ -z "${ANDROID_HOME:-}" ] && [ -d "$TOOLCHAIN/sdk" ]; then
  export ANDROID_HOME="$TOOLCHAIN/sdk"
fi
export ANDROID_SDK_ROOT="${ANDROID_HOME:-}"
if [ -d "$TOOLCHAIN/gradle/bin" ]; then
  export PATH="$TOOLCHAIN/gradle/bin:${JAVA_HOME:+$JAVA_HOME/bin:}$PATH"
fi

command -v java >/dev/null || { echo "ERROR: JDK 17 not found (set JAVA_HOME)"; exit 1; }
command -v gradle >/dev/null || { echo "ERROR: Gradle 8.9 not found (add to PATH)"; exit 1; }
[ -n "${ANDROID_HOME:-}" ] && [ -d "$ANDROID_HOME/platforms/android-35" ] || {
  echo "ERROR: Android SDK platform 35 not found (set ANDROID_HOME)"; exit 1; }

# Gradle (Java) does not read http_proxy/https_proxy env vars. If a proxy is
# configured in the environment, translate it into Gradle system properties
# (credentials stay in the process environment, never written to disk).
if [ -n "${https_proxy:-${http_proxy:-}}" ] && command -v python3 >/dev/null; then
  eval "$(python3 - <<'PY'
import os, shlex, urllib.parse
raw = os.environ.get("https_proxy") or os.environ.get("http_proxy") or ""
u = urllib.parse.urlparse(raw)
if u.hostname and u.port:
    opts = []
    for scheme in ("http", "https"):
        opts.append(f"-D{scheme}.proxyHost={u.hostname}")
        opts.append(f"-D{scheme}.proxyPort={u.port}")
        if u.username:
            opts.append(f"-D{scheme}.proxyUser={urllib.parse.unquote(u.username)}")
        if u.password:
            opts.append(f"-D{scheme}.proxyPassword={urllib.parse.unquote(u.password)}")
        opts.append(f"-D{scheme}.nonProxyHosts=localhost|127.0.0.1")
    print("export GRADLE_OPTS=" + shlex.quote(" ".join(opts)))
PY
)"
fi

cd "$REPO_DIR"
# Run the build in the client JVM: clearing org.gradle.jvmargs prevents
# Gradle from forking a single-use daemon (whose localhost socket does not
# work in restricted/sandboxed environments); heap is set via GRADLE_OPTS.
export GRADLE_OPTS="${GRADLE_OPTS:-} -Xmx1536m"
gradle --no-daemon -Dorg.gradle.jvmargs= :ema-junior:assembleDebug

APK="ema-junior/build/outputs/apk/debug/ema-junior-debug.apk"
test -s "$APK"
cp "$APK" "$HOME/workspace/ema-junior.apk"
echo "APK ready: $HOME/workspace/ema-junior.apk ($(stat -c%s "$HOME/workspace/ema-junior.apk") bytes)"
