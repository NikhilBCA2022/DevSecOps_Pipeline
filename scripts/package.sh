#!/usr/bin/env bash
# Builds ShopSphere_Complete_Project.zip next to the project folder, excluding dependencies, secrets and build output.
# Run from anywhere: bash scripts/package.sh   (the project folder should be named "ShopSphere")
set -euo pipefail
PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
NAME="$(basename "$PROJECT_DIR")"
PARENT="$(dirname "$PROJECT_DIR")"
OUT="$PARENT/ShopSphere_Complete_Project.zip"

[ "$NAME" = "ShopSphere" ] || echo "Warning: project folder is named '$NAME', so the archive's top-level folder will be '$NAME' instead of 'ShopSphere'."
command -v zip >/dev/null || { echo "zip is required (sudo apt install zip unzip)"; exit 1; }

rm -f "$OUT"
cd "$PARENT"
zip -rq "$OUT" "$NAME" \
  -x "*/node_modules/*" "*/.git/*" "*/.env" "*/.env.local" "*/.env.production" "*/.env.test" \
     "*/dist/*" "*/build/*" "*/coverage/*" "*/playwright-report/*" "*/test-results/*" "*.log" "*.zip"

unzip -tq "$OUT"
echo "Contents check:"
if unzip -Z1 "$OUT" | grep -E 'node_modules|/\.env$|\.log$'; then echo "ERROR: forbidden files in archive"; exit 1; fi
echo "  no node_modules, .env or log files"
echo "  $(unzip -Z1 "$OUT" | grep -c '\.env\.example$') .env.example files included"
echo "Created $OUT"
