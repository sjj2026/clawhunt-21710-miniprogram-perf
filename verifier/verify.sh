#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
VARIANT="${1:-solution}"
if [ ! -f "$VARIANT/miniprogram/utils/perf.js" ]; then echo "invalid variant: $VARIANT" >&2; exit 2; fi
mkdir -p artifacts
VERIFY_VARIANT="$VARIANT" node --test verifier/verify.test.mjs
