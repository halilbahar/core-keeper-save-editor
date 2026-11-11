#!/usr/bin/env bash
# Downloads the Windows build of Core Keeper into ./game using DepotDownloader.
# DepotDownloader itself is fetched (self-contained, no .NET needed) into ./.tools on first run.
# Usage: STEAM_USER=<name> ./download.sh   (Steam asks for password / Steam Guard on first run)
set -euo pipefail
cd "$(dirname "$0")"

: "${STEAM_USER:?Set STEAM_USER to the Steam account that owns Core Keeper}"

VERSION=3.4.0
case "$(uname -s)-$(uname -m)" in
  Linux-x86_64)          PLATFORM=linux-x64 ;;
  Linux-aarch64)         PLATFORM=linux-arm64 ;;
  Darwin-x86_64)         PLATFORM=macos-x64 ;;
  Darwin-arm64)          PLATFORM=macos-arm64 ;;
  MINGW*|MSYS*|CYGWIN*)  PLATFORM=windows-x64 ;;
  *) echo "Unsupported platform: $(uname -s)-$(uname -m)" >&2; exit 1 ;;
esac

TOOL_DIR=".tools/DepotDownloader-$VERSION-$PLATFORM"
if [ ! -d "$TOOL_DIR" ]; then
  mkdir -p "$TOOL_DIR"
  curl -fL "https://github.com/SteamRE/DepotDownloader/releases/download/DepotDownloader_$VERSION/DepotDownloader-$PLATFORM.zip" \
    -o "$TOOL_DIR.zip"
  unzip -q "$TOOL_DIR.zip" -d "$TOOL_DIR"
  rm "$TOOL_DIR.zip"
  chmod +x "$TOOL_DIR"/DepotDownloader*
fi

# Windows build, because AssetRipper only exports everything from it.
"$TOOL_DIR"/DepotDownloader -app 1621690 -os windows -username "$STEAM_USER" -remember-password -dir game
