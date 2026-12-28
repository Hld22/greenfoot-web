#!/usr/bin/env bash
# Builds app/runtime/greenfoot-web-runtime.jar from the Greenfoot core, ASM and java/adapters.
# Needs a JDK 17 or newer (for reproducible JAR timestamps); output is Java 11 bytecode.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
core="$root/java/greenfoot-core/greenfoot-core-3.7.1.jar"
asm="$root/java/lib/asm-9.7.1.jar"
out="${1:-$root/app/runtime/greenfoot-web-runtime.jar}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

mkdir -p "$work/adapters" "$work/jar" "$(dirname "$out")"
find "$root/java/adapters/src" -name '*.java' -print0 | sort -z |
  xargs -0 javac --release 11 -encoding UTF-8 -g:source,lines -Xlint:all,-options,-processing,-classfile \
    -cp "$core:$asm" -d "$work/adapters"

# Later entries win: the adapters replace greenfoot.sound.SoundFactory.
(cd "$work/jar" && jar xf "$asm" && rm -rf META-INF module-info.class && jar xf "$core")
cp -R "$work/adapters/." "$work/jar/"
cp "$root/licenses/"*.txt "$work/jar/" 2>/dev/null || true
jar --create --date=2026-01-01T00:00:00Z --no-manifest --file "$out" -C "$work/jar" .
echo "Built $out ($(wc -c < "$out") bytes)"
