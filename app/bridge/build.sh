#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BASE_JAR="$ROOT/variant-a-build/probe4-site/lib/greenfoot-probe.jar"
SRC="$ROOT/app/bridge/java"
BUILD="$ROOT/app/bridge/build"
OUT="$ROOT/app/bridge/lib/greenfoot-web-runtime.jar"

if [[ ! -f "$BASE_JAR" ]]; then
  echo "Missing Probe 4 base JAR: $BASE_JAR" >&2
  exit 2
fi
command -v javac >/dev/null || { echo "JDK required: javac not found." >&2; exit 2; }
command -v jar >/dev/null || { echo "JDK required: jar not found." >&2; exit 2; }

rm -rf "$BUILD"
mkdir -p "$BUILD/classes" "$(dirname "$OUT")"

# Compile the browser adapter against the already-tested original Greenfoot probe classes.
javac --release 11 -Xlint:none -cp "$BASE_JAR" -d "$BUILD/classes" \
  $(find "$SRC" -name '*.java' -print)

# Keep the proven Probe 4 classes and add the real Greenfoot Actor bridge classes.
cp "$BASE_JAR" "$OUT"
jar --update --file "$OUT" -C "$BUILD/classes" .

echo "Built integrated runtime: $OUT"
echo "Main class: variant.probe5.GreenfootBridgeLauncher"
