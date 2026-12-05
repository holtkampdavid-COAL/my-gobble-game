#!/bin/bash
# Stops and removes the background services. Player data in ~/BrainrotGames stays where it is.
source "$(cd "$(dirname "$0")" && pwd)/lib.sh"
for n in tunnel gobbletown hub awake backup update; do
  launchctl bootout "gui/$(id -u)/$ID.$n" 2>/dev/null; rm -f "$LA/$ID.$n.plist"
done
echo "Stopped. Your data is still in $ROOT."
