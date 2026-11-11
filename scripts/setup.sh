#!/usr/bin/env bash
# Creates ./venv and installs the Python dependencies.
# unityparser pins an old PyYAML that does not build on current Python, hence --no-deps for it.
set -euo pipefail
cd "$(dirname "$0")"

python3 -m venv venv
venv/bin/pip install -q Pillow PyYAML dnfile 'mcp<2'
venv/bin/pip install -q --no-deps unityparser==2.2.0
