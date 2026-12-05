#!/bin/bash
# Nightly: a safe copy of the player database into backups/, keeping the last 14 days.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/lib.sh"
DB="$GT/data/gobble.db"; [ -f "$DB" ] || exit 0
OUT="$GT/backups/gobble-$(date +%Y-%m-%d).db"
/usr/bin/sqlite3 "$DB" ".backup '$OUT'" && gzip -f "$OUT"
find "$GT/backups" -name 'gobble-*.db.gz' -mtime +14 -delete
echo "$(date '+%F %T') backup $OUT.gz"
