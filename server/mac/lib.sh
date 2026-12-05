# Shared settings and helpers for the Mac scripts (sourced, not run).
ROOT="$HOME/BrainrotGames"
GT="$ROOT/gobbletown"
APP="$GT/app"
LA="$HOME/Library/LaunchAgents"
ID="com.brainrotgames"
REPO="https://github.com/holtkampdavid-COAL/my-gobble-game.git"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

# write_agent NAME "arg1 arg2 ..." EXTRA_XML  -> ~/Library/LaunchAgents/com.brainrotgames.NAME.plist, then (re)start it
write_agent() {
  local name="$1" extra="$3" label="$ID.$1" plist="$LA/$ID.$1.plist" args=""
  local a; for a in $2; do args="$args    <string>$a</string>
"; done
  mkdir -p "$LA" "$GT/logs"
  cat > "$plist" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key>
  <array>
$args  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
    <key>PORT</key><string>8787</string>
    <key>HUB_PORT</key><string>8780</string>
    <key>GAME_DIR</key><string>$APP</string>
    <key>HUB_DIR</key><string>$APP/hub</string>
    <key>DATA_DIR</key><string>$GT/data</string>
  </dict>
  <key>WorkingDirectory</key><string>$ROOT</string>
  <key>StandardOutPath</key><string>$GT/logs/$name.log</string>
  <key>StandardErrorPath</key><string>$GT/logs/$name.log</string>
$extra
</dict>
</plist>
PL
  launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || true
  launchctl bootstrap "gui/$(id -u)" "$plist"
  echo "  started $label"
}
ALWAYS='  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>10</integer>'
