#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
GF_SRC="${GREENFOOT_SOURCE_DIR:-}"
BLUEJ_ROOT="${BLUEJ_SOURCE_DIR:-}"
if [[ -z "$GF_SRC" || ! -d "$GF_SRC/src/greenfoot" ]]; then
  echo "Set GREENFOOT_SOURCE_DIR to the extracted Greenfoot 3.7.1/greenfoot directory." >&2
  exit 2
fi
if [[ -z "$BLUEJ_ROOT" ]]; then BLUEJ_ROOT="$(dirname "$GF_SRC")/bluej"; fi
if [[ ! -d "$BLUEJ_ROOT/threadchecker/src" ]]; then
  echo "BlueJ source tree not found: $BLUEJ_ROOT" >&2
  exit 2
fi
CP=""
for d in "$GF_SRC/lib" "$BLUEJ_ROOT/lib"; do
  if [[ -d "$d" ]]; then
    while IFS= read -r -d '' jar; do CP="${CP:+$CP:}$jar"; done < <(find "$d" -name '*.jar' -print0)
  fi
done
OUT="$ROOT/build/classes"
rm -rf "$OUT" && mkdir -p "$OUT/images"
cp "$GF_SRC/imagelib/other/greenfoot.png" "$OUT/images/greenfoot.png"
SP="$ROOT/stubs:$GF_SRC/src:$BLUEJ_ROOT/threadchecker/src:$BLUEJ_ROOT/util/src:$BLUEJ_ROOT/boot/src:$BLUEJ_ROOT/src:$ROOT/src"
javac --release 11 -Xlint:none -cp "$CP" -sourcepath "$SP" -d "$OUT" \
  "$ROOT/stubs/greenfoot/util/GreenfootUtil.java" \
  "$ROOT/stubs/greenfoot/gui/input/KeyboardManager.java" \
  "$ROOT/stubs/greenfoot/gui/input/mouse/MousePollingManager.java" \
  "$ROOT/stubs/bluej/debugmgr/objectbench/ObjectBenchInterface.java" \
  "$GF_SRC/src/greenfoot/core/WorldHandler.java" \
  "$GF_SRC/src/greenfoot/core/Simulation.java" \
  "$ROOT/src/variant/probe/ProbeWorld.java" \
  "$ROOT/src/variant/probe/ProbeActor.java" \
  "$ROOT/src/variant/probe/SimulationProbeLauncher.java"
mkdir -p "$ROOT/lib"
jar --create --file "$ROOT/lib/greenfoot-probe.jar" --main-class variant.probe.SimulationProbeLauncher -C "$OUT" .
echo "Created $ROOT/lib/greenfoot-probe.jar"
