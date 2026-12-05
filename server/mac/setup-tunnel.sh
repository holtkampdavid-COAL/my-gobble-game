#!/bin/bash
# Connects this Mac to the internet through a Cloudflare Tunnel (no router changes, home IP stays hidden):
#   https://DOMAIN             -> games home page
#   https://gobbletown.DOMAIN  -> Gobble Town
#   https://blockparty.DOMAIN  -> Block Party (installed by the block-party repo's mac/install.sh)
# Usage: bash setup-tunnel.sh davidsbrainrotgames.com
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/lib.sh"
DOMAIN="${1:?Usage: setup-tunnel.sh yourdomain.com}"
NAME="brainrotgames"

if [ ! -f "$HOME/.cloudflared/cert.pem" ]; then
  echo "A Cloudflare page opens in your browser. Pick $DOMAIN and click Authorize."
  cloudflared tunnel login
fi
TID="$(cloudflared tunnel list 2>/dev/null | awk -v n="$NAME" '$2==n{print $1}' | head -1)"
if [ -z "$TID" ]; then
  cloudflared tunnel create "$NAME" >/dev/null
  TID="$(cloudflared tunnel list 2>/dev/null | awk -v n="$NAME" '$2==n{print $1}' | head -1)"
fi
[ -n "$TID" ] || { echo "Could not create the tunnel."; exit 1; }
echo "Tunnel $NAME: $TID"

mkdir -p "$ROOT/tunnel"
cat > "$ROOT/tunnel/config.yml" <<YML
tunnel: $TID
credentials-file: $HOME/.cloudflared/$TID.json
ingress:
  - hostname: gobbletown.$DOMAIN
    service: http://127.0.0.1:8787
  - hostname: blockparty.$DOMAIN
    service: http://127.0.0.1:8788
  - hostname: $DOMAIN
    service: http://127.0.0.1:8780
  - hostname: www.$DOMAIN
    service: http://127.0.0.1:8780
  - service: http_status:404
YML
for h in "$DOMAIN" "www.$DOMAIN" "gobbletown.$DOMAIN" "blockparty.$DOMAIN"; do
  cloudflared tunnel route dns --overwrite-dns "$NAME" "$h"
done
write_agent tunnel "$(command -v cloudflared) tunnel --no-autoupdate --config $ROOT/tunnel/config.yml run" "$ALWAYS"
echo "Done. In a minute or two: https://$DOMAIN and https://gobbletown.$DOMAIN"
