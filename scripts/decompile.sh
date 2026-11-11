#!/usr/bin/env bash
# Decompiles the game's own assemblies (Pug*.dll) to C# in ./dump/src/<Assembly>/ with ILSpy (ilspycmd).
# The game is a Mono build, so the DLLs contain the full IL and decompile to readable source (no Ghidra needed).
# A .NET SDK and ilspycmd are installed into ./.tools on first run. Assemblies whose sha256 did not change since
# the last run are skipped.
# Usage: ./decompile.sh            (FORCE=1 ./decompile.sh to redo everything)
set -euo pipefail
cd "$(dirname "$0")"

MANAGED=game/CoreKeeper_Data/Managed
SRC=dump/src
ILSPY_VERSION=10.1.1.8388   # 11.x only ships as a native binary that needs a newer glibc

[ -d "$MANAGED" ] || { echo "No $MANAGED: run download.sh first" >&2; exit 1; }

export DOTNET_ROOT="$PWD/.tools/dotnet" DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
DOTNET="$DOTNET_ROOT/dotnet"
if [ ! -x "$DOTNET" ]; then
  curl -fsSL https://dot.net/v1/dotnet-install.sh -o .tools/dotnet-install.sh
  bash .tools/dotnet-install.sh --channel 10.0 --install-dir "$DOTNET_ROOT"
  rm .tools/dotnet-install.sh
fi

ILSPY_DLL=$(find .tools/ilspycmd -name ilspycmd.dll 2>/dev/null | head -1 || true)
if [ -z "$ILSPY_DLL" ]; then
  "$DOTNET" tool install ilspycmd --version "$ILSPY_VERSION" --tool-path .tools/ilspycmd >/dev/null
  ILSPY_DLL=$(find .tools/ilspycmd -name ilspycmd.dll | head -1)
fi

mkdir -p "$SRC"
for dll in "$MANAGED"/Pug*.dll; do
  name=$(basename "$dll" .dll)
  sha=$(sha256sum "$dll" | cut -d' ' -f1)
  if [ -z "${FORCE:-}" ] && [ "$(cat "$SRC/$name.sha256" 2>/dev/null)" = "$sha" ] && [ -d "$SRC/$name" ]; then
    continue
  fi
  echo "Decompiling $name"
  rm -rf "$SRC/${name:?}" "$SRC/$name.sha256"
  "$DOTNET" "$ILSPY_DLL" -p -r "$MANAGED" -o "$SRC/$name" "$dll" >/dev/null 2>&1
  echo "$sha" > "$SRC/$name.sha256"
done
echo "Decompiled sources in $PWD/$SRC"
