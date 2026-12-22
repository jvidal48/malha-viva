#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/build.sh
node scripts/validate-artifact.mjs
node --check cidades/mural.js
node --check cidades/regional.js
node scripts/test.mjs
node testes/horas.mjs
node testes/regional.mjs
node testes/mural.mjs
node --check dist/client/cidades/mais.js
node testes/mais.mjs

node testes/eventos.mjs
node testes/cache.mjs
node testes/nivel.mjs evidencias/serie.ndjson
