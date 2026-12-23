# Gobble Town home server

Runs Gobble Town from a Mac as an always-on server for **davidsbrainrotgames.com**:

- `https://davidsbrainrotgames.com`: the games home page (`hub/`), with one big tile per game
- `https://gobbletown.davidsbrainrotgames.com`: Gobble Town

What the server does (`server.js`):

- Serves the game files (never the `server/` folder, `.git` or the data).
- Saves every player's progress (coins, school wins, trails, stickers, stars, streak and legacy rewards) and every round's score in one SQLite file: `~/BrainrotGames/gobbletown/data/gobble.db`.
- Recognizes a returning phone by a secret token kept on the phone. A player can also save their progress under a name + 4-digit PIN and get it back on another phone (5 wrong PINs pause tries for 15 minutes).
- Runs the PeerJS matchmaking for "Play with friends" at `/peerjs`, so the public PeerJS server isn't needed.

The game still works on its own (GitHub Pages, any plain web server). It finds no server there and saves only on the phone; the **Me** and **Top** tabs only show when the home server is there.

## On the Mac

```
~/BrainrotGames/
  gobbletown/app/       this repo (updated from GitHub every 15 minutes)
  gobbletown/data/      gobble.db: all players and scores
  gobbletown/backups/   nightly copies, last 14 days
  gobbletown/logs/      one log per service
  tunnel/config.yml     Cloudflare Tunnel settings
```

Setup (needs [Homebrew](https://brew.sh)):

```
bash server/mac/install.sh                               # services: game, home page, keep-awake, backup, update
bash ~/BrainrotGames/gobbletown/app/server/mac/setup-tunnel.sh davidsbrainrotgames.com
```

Background services (launchd, in `~/Library/LaunchAgents/com.brainrotgames.*`): `gobbletown` (port 8787), `hub` (port 8780), `tunnel` (cloudflared), `awake` (keeps the Mac from sleeping while plugged in), `backup` (3:30 AM), `update` (every 15 minutes). They start when you log in and restart if they crash. `uninstall.sh` stops them and keeps the data.

Run it by hand for testing: `cd server && npm ci && npm start`, then open http://localhost:8787. Needs Node 22.13 or newer.

## Adding another game

Give it its own port and service, add a `hostname:` line for `newgame.davidsbrainrotgames.com` to `tunnel/config.yml`, run `cloudflared tunnel route dns brainrotgames newgame.davidsbrainrotgames.com`, and add a tile to `GAMES` in `hub/index.html`.

### One player in every game

This server keeps the players for every game on the site. Another game's own little server passes `/api/*`
through to it (Block Party does this from port 8788), so a name + PIN is the same player everywhere. Besides the
token each game keeps in localStorage, the server sets an HttpOnly `gobbleToken` cookie for the whole site, so the
same phone is recognized in every game. Block Party's progress is in `bp_saves`, its scores in `bp_scores`
(`/api/bp/sync`, `/api/bp/score`, `/api/bp/top`).

Coins are one wallet for all games (`players.wallet`). Each sync applies only the change since that game last
heard from the server: Gobble Town's change is its new coins minus the stored profile's coins (when its copy is
newer); Block Party sends `cb`, the total it last got back. The first time, the wallet starts as the sum of the
coins the player had in each game.
