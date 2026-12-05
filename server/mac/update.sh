#!/bin/bash
# Every 15 minutes: pick up new game versions from GitHub. Game files go live right away;
# if the server code changed, the background services restart.
set -uo pipefail
source "$(cd "$(dirname "$0")" && pwd)/lib.sh"
cd "$APP" || exit 0
BR="$(git rev-parse --abbrev-ref HEAD)"
git fetch -q origin "$BR" || exit 0
OLD="$(git rev-parse HEAD)" NEW="$(git rev-parse "origin/$BR")"
[ "$OLD" = "$NEW" ] && exit 0
git reset -q --hard "origin/$BR"
echo "$(date '+%F %T') updated $BR ${OLD:0:7} -> ${NEW:0:7}"
if git diff --name-only "$OLD" "$NEW" | grep -q '^server/'; then
  git diff --name-only "$OLD" "$NEW" | grep -q '^server/package' && (cd server && npm ci --omit=dev --no-audit --no-fund --silent)
  launchctl kickstart -k "gui/$(id -u)/$ID.gobbletown"
  launchctl kickstart -k "gui/$(id -u)/$ID.hub"
  echo "  restarted servers"
fi
