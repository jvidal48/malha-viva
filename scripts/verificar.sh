#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/build.sh
node scripts/validate-artifact.mjs
node scripts/test.mjs
python3 -m unittest ponte/test_coleta.py
node ponte/disparador/test.mjs
node testes/idw.mjs
