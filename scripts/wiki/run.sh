#!/bin/sh
# Fetch the wiki data and diff it against src/app/data. Run from anywhere; stdlib python only.
set -e
cd "$(dirname "$0")/.."
PY=python3; [ -x venv/bin/python ] && PY=venv/bin/python  # venv: ConditionID names for the id check
$PY wiki/fetch.py
$PY wiki/compare.py
$PY wiki/selftest.py
