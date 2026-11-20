#!/usr/bin/env bash
# Whole pipeline after a Core Keeper update: game files -> dump -> decompiled C# -> data -> wiki cross-check.
# Every step skips itself when its input did not change (game sha256, DLL sha256, parse-code hash).
# Usage: STEAM_USER=<name> ./update.sh   (without STEAM_USER the download is skipped and ./game is used as is)
set -euo pipefail
cd "$(dirname "$0")"

[ -x venv/bin/python ] || ./setup.sh
[ -z "${STEAM_USER:-}" ] || ./download.sh
./extract.sh
./decompile.sh
venv/bin/python items.py
venv/bin/python item_categories.py
venv/bin/python conditions.py
venv/bin/python talents.py
venv/bin/python pets.py
venv/bin/python bags.py
venv/bin/python pouches.py
venv/bin/python placeholders.py
venv/bin/python deploy.py
wiki/run.sh
echo
echo "Open findings: scripts/wiki/report.md. If any are new, follow scripts/wiki/AGENT.md."
