#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
VARIANT="${1:-solution}"
if [ ! -d "$VARIANT" ]; then echo "unknown variant: $VARIANT" >&2; exit 2; fi
mkdir -p artifacts
case "$VARIANT" in
  solution|workspace) ;;
  *) echo "unknown variant: $VARIANT" >&2; exit 2 ;;
esac
VERIFY_VARIANT="$VARIANT" node --test verifier/verify.test.mjs
