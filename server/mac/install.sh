#!/bin/bash
# Sets up Gobble Town and the games home page as always-on background services on this Mac.
# Safe to run again: it updates what is there and keeps all saved player data.
#   bash install.sh              (uses the main branch)
#   BRANCH=some-branch bash install.sh
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/lib.sh"
BRANCH="${BRANCH:-main}"

echo "1. Tools"
if ! command -v brew >/dev/null; then
  echo "Homebrew is needed first. Install it from https://brew.sh, then run this again."; exit 1; fi
command -v node >/dev/null || brew install node
if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)'; then brew upgrade node || brew install node; fi
command -v cloudflared >/dev/null || brew install cloudflared
command -v git >/dev/null || brew install git
echo "  node $(node -v), $(cloudflared --version 2>&1 | head -1)"

echo "2. Folders in $ROOT"
mkdir -p "$GT/data" "$GT/backups" "$GT/logs" "$ROOT/tunnel"
if [ -d "$APP/.git" ]; then
  git -C "$APP" fetch -q origin "$BRANCH"
  git -C "$APP" checkout -q "$BRANCH" 2>/dev/null || git -C "$APP" checkout -q -b "$BRANCH" "origin/$BRANCH"
  git -C "$APP" reset -q --hard "origin/$BRANCH"
else
  git clone -q -b "$BRANCH" "$REPO" "$APP"
fi
(cd "$APP/server" && npm ci --omit=dev --no-audit --no-fund --silent)
echo "  game code: $APP ($BRANCH @ $(git -C "$APP" rev-parse --short HEAD))"

echo "3. Background services"
NODE="$(command -v node)"
write_agent gobbletown "$NODE --disable-warning=ExperimentalWarning $APP/server/server.js" "$ALWAYS"
write_agent hub "$NODE $APP/server/hub.js" "$ALWAYS"
# keep the Mac from going to sleep while it is plugged in (the screen can still turn off)
write_agent awake "/usr/bin/caffeinate -s" "$ALWAYS"
write_agent backup "/bin/bash $APP/server/mac/backup.sh" '  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>3</integer><key>Minute</key><integer>30</integer></dict>'
write_agent update "/bin/bash $APP/server/mac/update.sh" '  <key>StartInterval</key><integer>900</integer>'
if [ -f "$ROOT/tunnel/config.yml" ]; then
  write_agent tunnel "$(command -v cloudflared) tunnel --no-autoupdate --config $ROOT/tunnel/config.yml run" "$ALWAYS"
fi

echo "4. Check"
for i in 1 2 3 4 5 6 7 8 9 10; do curl -fs http://127.0.0.1:8787/api/health >/dev/null && break; sleep 1; done
curl -fs http://127.0.0.1:8787/api/health >/dev/null && echo "  Gobble Town is running: http://localhost:8787" || { echo "  Gobble Town did not start. See $GT/logs/gobbletown.log"; exit 1; }
curl -fs http://127.0.0.1:8780/ >/dev/null && echo "  Games home page is running: http://localhost:8780" || echo "  Home page did not start. See $GT/logs/hub.log"
[ -f "$ROOT/tunnel/config.yml" ] || echo "Next: bash $APP/server/mac/setup-tunnel.sh davidsbrainrotgames.com"
