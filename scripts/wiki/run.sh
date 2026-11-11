#!/bin/sh
# Fetch the wiki data and diff it against src/app/data. Run from anywhere; stdlib python only.
set -e
cd "$(dirname "$0")/.."
python3 wiki/fetch.py
python3 wiki/compare.py
python3 wiki/selftest.py
