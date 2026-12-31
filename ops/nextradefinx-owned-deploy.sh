#!/usr/bin/env bash
set -Eeuo pipefail

# Deploy from the IZAKHONO Code / Builder-provided source tree.
# No hosted Git provider is contacted by this deployment entry point.
SOURCE_DIR="${NEXTRADE_SOURCE_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
if [ ! -f "$SOURCE_DIR/package.json" ] || [ ! -f "$SOURCE_DIR/scripts/deploy-owned.sh" ]; then
  echo "IZAKHONO source tree is incomplete; deployment refused." >&2
  exit 1
fi

cd "$SOURCE_DIR"
exec "$SOURCE_DIR/scripts/deploy-owned.sh"
