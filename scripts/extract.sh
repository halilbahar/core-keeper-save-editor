#!/usr/bin/env bash
# Exports ./game into ./dump/CoreKeeper with AssetRipper (headless), then clears the stale parse caches.
# AssetRipper is fetched into ./.tools on first run (Free edition, Linux/macOS).
# Usage: ./extract.sh   (FORCE=1 ./extract.sh to re-export unchanged game files)
set -euo pipefail
cd "$(dirname "$0")"

VERSION=2.0.0
PORT=8765
OUT="$PWD/dump/CoreKeeper"

[ -d game ] || { echo "No ./game folder: run download.sh first" >&2; exit 1; }

case "$(uname -s)-$(uname -m)" in
  Linux-x86_64)          PLATFORM=linux_x64 ;;
  Linux-aarch64)         PLATFORM=linux_arm64 ;;
  Darwin-x86_64)         PLATFORM=mac_x64 ;;
  Darwin-arm64)          PLATFORM=mac_arm64 ;;
  *) echo "Unsupported platform: $(uname -s)-$(uname -m)" >&2; exit 1 ;;
esac

TOOL_DIR=".tools/AssetRipper-$VERSION"
BIN="$TOOL_DIR/AssetRipper.GUI.Free"
if [ ! -x "$BIN" ]; then
  mkdir -p "$TOOL_DIR"
  curl -fL "https://github.com/AssetRipper/AssetRipper/releases/download/$VERSION/AssetRipper_$PLATFORM.tar.xz" \
    -o "$TOOL_DIR.tar.xz"
  tar -xf "$TOOL_DIR.tar.xz" -C "$TOOL_DIR"
  rm "$TOOL_DIR.tar.xz"
  chmod +x "$BIN"
fi

# Skip the export when the game files are unchanged since the last one (FORCE=1 overrides).
STAMP="$PWD/dump/.game.sha256"
GAME_SHA=$(find game -type f -not -path 'game/.DepotDownloader/*' -print0 | sort -z | xargs -0 sha256sum | sha256sum | cut -d' ' -f1)
if [ -z "${FORCE:-}" ] && [ -d "$OUT" ] && [ "$(cat "$STAMP" 2>/dev/null)" = "$GAME_SHA" ]; then
  echo "Game files unchanged, dump is up to date (FORCE=1 to re-export)"
  exit 0
fi

"$BIN" --headless --port "$PORT" >/dev/null 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null || true' EXIT

for _ in $(seq 60); do
  curl -fs "localhost:$PORT/" >/dev/null && break
  sleep 1
done

rm -rf "$OUT"
curl -fs -X POST "localhost:$PORT/LoadFolder" --data-urlencode "path=$PWD/game" >/dev/null
curl -fs -X POST "localhost:$PORT/Export/UnityProject" --data-urlencode "path=$OUT" >/dev/null

# Parsed pickles of the previous dump would mask the new one.
rm -rf .cache
echo "$GAME_SHA" > "$STAMP"
echo "Exported to $OUT"
