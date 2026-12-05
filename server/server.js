// Gobble Town home server: serves the game, keeps every player's progress and scores in one
// SQLite file, and runs the PeerJS matchmaking that "Play with friends" uses.
// Run: node server.js   (settings come from environment variables, see README-server.md)
'use strict';
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const http = require('http');
const express = require('express');
const { ExpressPeerServer } = require('peer');
const { DatabaseSync } = require('node:sqlite');

const PORT = +process.env.PORT || 8787;
const HOST = process.env.HOST || '127.0.0.1';           // only this Mac; the Cloudflare tunnel connects locally
const GAME_DIR = path.resolve(process.env.GAME_DIR || path.join(__dirname, '..'));
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
fs.mkdirSync(DATA_DIR, { recursive: true });

/* ---------------- database ---------------- */
const db = new DatabaseSync(path.join(DATA_DIR, 'gobble.db'));
db.exec(`
PRAGMA journal_mode=WAL;
PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS players(
  id INTEGER PRIMARY KEY,
  token_hash TEXT UNIQUE NOT NULL,        -- sha256 of the secret device token
  name TEXT,                              -- display name (latest one used)
  claim_name TEXT UNIQUE COLLATE NOCASE,  -- name reserved with a PIN, for restoring on another phone
  pin_hash TEXT,
  profile TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  seen_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS scores(
  id INTEGER PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id),
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  score INTEGER NOT NULL,
  place INTEGER,
  players INTEGER,
  mode TEXT,
  boost REAL,
  friends INTEGER,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS scores_city ON scores(city, score DESC);
CREATE INDEX IF NOT EXISTS scores_player ON scores(player_id);
CREATE INDEX IF NOT EXISTS scores_top ON scores(city, boost, player_id, score);
-- extra phones of a player (after a name + PIN restore) point at the same player
CREATE TABLE IF NOT EXISTS devices(token_hash TEXT PRIMARY KEY, player_id INTEGER NOT NULL REFERENCES players(id), at INTEGER NOT NULL);
`);

// rounds remember how long they lasted (added later, so older databases get the column here)
if (!db.prepare("SELECT 1 FROM pragma_table_info('scores') WHERE name='secs'").get()) db.exec('ALTER TABLE scores ADD COLUMN secs INTEGER DEFAULT 0');

const CITIES = ['town', 'chicago', 'newyork', 'dc', 'london', 'tokyo'];
const now = () => Date.now();
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const newToken = () => crypto.randomBytes(24).toString('base64url');

/* ---------------- profile merge ----------------
   A profile is what the phone keeps in localStorage: { t, beat:[], best, save:{coins, owned, trails, skin, trail,
   stickers, stars:{}, daily, streak, lastAll} }. Lists are joined, stars and best keep the highest value, and the
   rest (coins, skin, streak...) comes from whichever copy was changed last. */
const uniq = (a, b) => [...new Set([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])])].filter(x => typeof x === 'string' && x.length < 40).slice(0, 200);
function merge(oldP, newP) {
  oldP = oldP || {}; newP = newP || {};
  const newer = (+newP.t || 0) >= (+oldP.t || 0) ? newP : oldP, older = newer === newP ? oldP : newP;
  const os = older.save || {}, ns = newer.save || {};
  const save = Object.assign({}, os, ns);
  save.owned = uniq(os.owned, ns.owned); save.trails = uniq(os.trails, ns.trails); save.stickers = uniq(os.stickers, ns.stickers);
  save.stars = {};
  for (const c of CITIES) { const v = Math.max(+(os.stars || {})[c] || 0, +(ns.stars || {})[c] || 0); if (v) save.stars[c] = Math.min(3, v); }
  save.coins = Math.max(0, Math.min(1e7, Math.round(+save.coins || 0)));
  return {
    t: Math.max(+oldP.t || 0, +newP.t || 0),
    beat: uniq(oldP.beat, newP.beat).filter(c => CITIES.includes(c)),
    best: Math.max(+oldP.best || 0, +newP.best || 0),
    name: String(newer.name || older.name || '').slice(0, 12),
    save,
  };
}

/* ---------------- names ---------------- */
const BAD = ['fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'nigg', 'fag', 'slut', 'whore', 'rape', 'nazi', 'penis', 'vagina', 'asshole', 'bastard', 'porn', 'sex'];
const cleanName = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const badName = s => { const k = s.toLowerCase().replace(/[^a-z]/g, '').replace(/0/g, 'o'); return BAD.some(w => k.includes(w)); };

/* ---------------- PIN guessing limits ---------------- */
const tries = new Map();   // key -> {n, until}
// 5 wrong PINs for one name, or 20 from one internet address, pause tries for 15 minutes
function limited(key) { const t = tries.get(key); return t && t.n >= (key[0] === 'i' ? 20 : 5) && t.until > now(); }
function failed(key) { const t = tries.get(key) || { n: 0, until: 0 }; if (t.until < now()) t.n = 0; t.n++; t.until = now() + 15 * 60e3; tries.set(key, t); }
setInterval(() => { for (const [k, t] of tries) if (t.until < now()) tries.delete(k); }, 10 * 60e3).unref();
const hashPin = (pin, salt = crypto.randomBytes(16).toString('hex')) => salt + ':' + crypto.scryptSync(pin, salt, 32).toString('hex');
function pinOk(pin, stored) {
  if (!stored) return false; const [salt, h] = stored.split(':');
  const a = Buffer.from(hashPin(pin, salt).split(':')[1], 'hex'), b = Buffer.from(h, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* ---------------- queries ---------------- */
const q = {
  byOwnToken: db.prepare('SELECT * FROM players WHERE token_hash=?'),
  byDevice: db.prepare('SELECT p.* FROM devices d JOIN players p ON p.id=d.player_id WHERE d.token_hash=?'),
  byId: db.prepare('SELECT * FROM players WHERE id=?'),
  addDevice: db.prepare('INSERT INTO devices(token_hash,player_id,at) VALUES(?,?,?)'),
  byClaim: db.prepare('SELECT * FROM players WHERE claim_name=?'),
  insert: db.prepare('INSERT INTO players(token_hash,name,profile,created_at,seen_at) VALUES(?,?,?,?,?)'),
  seen: db.prepare('UPDATE players SET seen_at=? WHERE id=?'),
  saveProfile: db.prepare('UPDATE players SET profile=?, name=COALESCE(?,name), seen_at=? WHERE id=?'),
  claim: db.prepare('UPDATE players SET claim_name=?, pin_hash=?, name=? WHERE id=?'),
  setToken: db.prepare('UPDATE players SET token_hash=? WHERE id=?'),
  addScore: db.prepare('INSERT INTO scores(player_id,name,city,score,place,players,mode,boost,friends,at,secs) VALUES(?,?,?,?,?,?,?,?,?,?,?)'),
  top: db.prepare(`SELECT name, MAX(score) AS score, player_id FROM scores WHERE city=? AND boost=1 GROUP BY player_id ORDER BY score DESC LIMIT 10`),
  myBest: db.prepare('SELECT city, MAX(score) AS score FROM scores WHERE player_id=? AND boost=1 GROUP BY city'),
  stats: db.prepare('SELECT COUNT(*) AS games, SUM(place=1) AS wins, SUM(secs) AS secs FROM scores WHERE player_id=?'),
  named: db.prepare('SELECT * FROM players WHERE claim_name IS NOT NULL'),
};
const byToken = tok => (tok.length >= 20 && tok.length <= 64 ? q.byOwnToken.get(sha(tok)) || q.byDevice.get(sha(tok)) : null);
/* ---------------- Gobble Score: one total for everything a player has done ----------------
   The #1 player on this list gives the game its name ("Zed's Gobble Town"). Only players who saved a
   name with a PIN are on the list, so nobody can show up under someone else's name. */
const POINTS = { city: 1000, star: 250, sticker: 100, win: 100, game: 10, minute: 5, item: 50, streak: 25 };
function gobbleScore(p, st) {
  const prof = JSON.parse(p.profile || '{}'), sv = prof.save || {};
  const stars = Object.values(sv.stars || {}).reduce((a, b) => a + Math.min(3, +b || 0), 0);
  const items = (sv.owned || []).filter(x => x !== 'classic').length + (sv.trails || []).filter(x => x !== 'none').length;
  const parts = {
    city: (prof.beat || []).length, star: stars, sticker: (sv.stickers || []).length, win: st.wins || 0,
    game: st.games || 0, minute: Math.floor((st.secs || 0) / 60), item: items, streak: Math.min(+sv.streak || 0, 365),
  };
  let total = 0; for (const k in POINTS) total += parts[k] * POINTS[k];
  return { total, parts };
}
let leadersCache = null, leadersAt = 0;
function leaders() {
  if (leadersCache && now() - leadersAt < 15000) return leadersCache;
  const list = q.named.all().map(p => ({ id: p.id, name: p.claim_name, total: gobbleScore(p, q.stats.get(p.id)).total }))
    .filter(r => r.total > 0 && !badName(r.name)).sort((a, b) => b.total - a.total || a.id - b.id);
  leadersCache = list; leadersAt = now(); return list;
}
function publicPlayer(p) {
  const st = q.stats.get(p.id), gs = gobbleScore(p, st), L = leaders(), i = L.findIndex(r => r.id === p.id);
  return { name: p.name || '', claimed: p.claim_name || null, hasPin: !!p.pin_hash, games: st.games || 0, wins: st.wins || 0,
    total: gs.total, parts: gs.parts, rank: i >= 0 ? i + 1 : null, minutes: Math.floor((st.secs || 0) / 60),
    profile: JSON.parse(p.profile || '{}'), best: Object.fromEntries(q.myBest.all(p.id).map(r => [r.city, r.score])) };
}
function auth(req, res) {
  const tok = String(req.get('x-gobble-token') || '');
  const p = byToken(tok);
  if (!p) { res.status(401).json({ error: 'unknown player' }); return null; }
  q.seen.run(now(), p.id); return p;
}
const ip = req => req.get('cf-connecting-ip') || req.socket.remoteAddress || '?';

/* ---------------- app ---------------- */
const app = express();
app.disable('x-powered-by');
app.use('/api', express.json({ limit: '64kb' }));
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

app.get('/api/health', (req, res) => res.json({ ok: true, server: 'gobbletown', peer: '/peerjs' }));

// First visit makes a new player; a returning phone sends its token and gets its progress back.
app.post('/api/hello', (req, res) => {
  const tok = String(req.get('x-gobble-token') || '');
  let p = byToken(tok), token = null;
  if (!p) {
    token = newToken();
    const prof = merge({}, req.body && req.body.profile);
    const r = q.insert.run(sha(token), cleanName(prof.name) || null, JSON.stringify(prof), now(), now());
    p = q.byId.get(r.lastInsertRowid);
  } else {
    const prof = merge(JSON.parse(p.profile || '{}'), req.body && req.body.profile);
    q.saveProfile.run(JSON.stringify(prof), cleanName(prof.name) || null, now(), p.id);
    p = q.byId.get(p.id);
  }
  res.json(Object.assign({ token }, publicPlayer(p)));
});

app.put('/api/profile', (req, res) => {
  const p = auth(req, res); if (!p) return;
  const prof = merge(JSON.parse(p.profile || '{}'), req.body && req.body.profile);
  q.saveProfile.run(JSON.stringify(prof), cleanName(prof.name) || null, now(), p.id);   // the board catches up within 15 s
  res.json({ profile: prof });
});

app.post('/api/score', (req, res) => {
  const p = auth(req, res); if (!p) return;
  const b = req.body || {}, city = String(b.city || '');
  const score = Math.round(+b.score || 0), boost = +b.boost || 1;
  if (!CITIES.includes(city) || !(score >= 0) || score > 5e6) return res.status(400).json({ error: 'bad score' });
  // scores go under the player's own board name; a typed name that belongs to someone else is never used
  let name = p.claim_name || cleanName(b.name) || 'Player';
  if (!p.claim_name) { const o = q.byClaim.get(name); if (o && o.id !== p.id) name = 'Player'; }
  const secs = Math.max(0, Math.min(1800, Math.round(+b.secs || 0)));
  q.addScore.run(p.id, badName(name) ? 'Player' : name, city, score, Math.max(1, Math.min(8, +b.place || 1)),
    Math.max(1, Math.min(8, +b.players || 1)), b.mode === 'normal' ? 'normal' : 'easy', boost, b.friends ? 1 : 0, now(), secs);
  leadersCache = null; topCache = null;
  res.json({ ok: true });
});

const DEFAULT_CHAMP = 'Pete', CHAMP_MIN = 500;
// The Gobble Score leaderboard. Also read by the games home page (another address), so any site may read it.
app.get('/api/leaders', (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  const L = leaders();
  // Until someone passes CHAMP_MIN points, the game is "Pete's Gobble Town" (David's pick).
  const champ = L[0] && L[0].total > CHAMP_MIN ? { name: L[0].name, total: L[0].total } : { name: DEFAULT_CHAMP, total: 0, standIn: true, need: CHAMP_MIN };
  res.json({ champion: champ, list: L.slice(0, 20).map(r => ({ name: r.name, total: r.total })), points: POINTS });
});

// Best round in each city. Kept in memory until a new score comes in.
let topCache = null;
app.get('/api/top', (req, res) => {
  if (!topCache) { topCache = {}; for (const c of CITIES) topCache[c] = q.top.all(c).map(r => ({ name: r.name, score: r.score })); }
  res.json(topCache);
});

// The name typed on the start screen becomes the player's name on the champions board, with no extra step.
// Each name belongs to one player; a PIN (below) is only needed to bring it to another phone.
const DEFAULT_NAMES = new Set(['me', 'player', 'you', 'name']);
q.setName = db.prepare('UPDATE players SET claim_name=?, name=? WHERE id=?');
// Step 2 of the start screen: a name and a 4-number PIN. { check: true } only says whose the name is.
// Otherwise a free name (or this player's own name without a PIN yet) is saved with the PIN. A taken name
// answers 409, and the phone then tries the PIN with /api/restore to bring that player's progress over.
app.post('/api/name', (req, res) => {
  const p = auth(req, res); if (!p) return;
  const b = req.body || {}, name = cleanName(b.name), pin = String(b.pin || '');
  if (name.length < 2 || DEFAULT_NAMES.has(name.toLowerCase())) return res.status(400).json({ error: 'Type your name (at least 2 letters).' });
  if (badName(name)) return res.status(400).json({ error: 'Please pick a different name.' });
  const other = q.byClaim.get(name), mine = !!other && other.id === p.id;
  if (other && !mine) return res.status(409).json({ error: other.pin_hash ? other.claim_name + ' is taken. If that’s you, type your PIN.' : 'Someone already has the name ' + other.claim_name + '. Pick another name.', taken: true, hasPin: !!other.pin_hash, name: other.claim_name });
  if (b.check) return res.json(Object.assign(publicPlayer(p), { status: mine ? 'mine' : 'free', mineHasPin: mine && !!p.pin_hash }));
  if (mine && p.pin_hash) return res.json(publicPlayer(p));
  if (!/^\d{4}$/.test(pin)) return res.status(400).json({ error: 'Pick a 4-number PIN.', needPin: true });
  q.claim.run(name, hashPin(pin), name, p.id); leadersCache = null;
  res.json(publicPlayer(q.byId.get(p.id)));
});

// Reserve a name with a 4-digit PIN so this progress can be brought back on another phone.
app.post('/api/claim', (req, res) => {
  const p = auth(req, res); if (!p) return;
  const name = cleanName(req.body && req.body.name), pin = String((req.body && req.body.pin) || '');
  if (name.length < 2) return res.status(400).json({ error: 'Pick a name with at least 2 letters.' });
  if (badName(name)) return res.status(400).json({ error: 'Please pick a different name.' });
  if (!/^\d{4}$/.test(pin)) return res.status(400).json({ error: 'The PIN must be 4 numbers.' });
  const other = q.byClaim.get(name);
  if (other && other.id !== p.id) return res.status(409).json({ error: 'Someone already saved that name. Try another one.' });
  q.claim.run(name, hashPin(pin), name, p.id); leadersCache = null;
  res.json(publicPlayer(q.byId.get(p.id)));
});

// On a new phone: name + PIN gives back that player's progress, merged with what this phone already has.
app.post('/api/restore', (req, res) => {
  const name = cleanName(req.body && req.body.name), pin = String((req.body && req.body.pin) || '');
  const keyN = 'n:' + name.toLowerCase(), keyI = 'i:' + ip(req);
  if (limited(keyN) || limited(keyI)) return res.status(429).json({ error: 'Too many wrong tries. Wait 15 minutes and try again.' });
  const p = name ? q.byClaim.get(name) : null;
  if (!p || !pinOk(pin, p.pin_hash)) { failed(keyN); failed(keyI); return res.status(403).json({ error: 'That name and PIN don’t match.' }); }
  // the saved player's coins, skin and streak win; cities, skins, stickers and stars from this phone are added on
  const prof = merge(Object.assign({}, req.body && req.body.profile, { t: 0 }), JSON.parse(p.profile || '{}'));
  const token = newToken();   // a fresh token for this phone; the player's other phones keep theirs working too
  q.addDevice.run(sha(token), p.id, now());
  q.saveProfile.run(JSON.stringify(prof), null, now(), p.id);
  res.json(Object.assign({ token }, publicPlayer(q.byId.get(p.id))));
});

/* ---------------- Multiplayer lobby: tap Multiplayer, get matched with whoever else is waiting ----------------
   Lobbies hold up to 4 players and live only in memory. The first player in a lobby hosts the game room
   (the same PeerJS room "Play with friends" uses) and tells the server its code; everyone else joins that code.
   Once 2 players are in, a 20 second countdown starts (3 seconds when the lobby is full); then the host starts
   the round and computer players fill any open spots. Phones check in every couple of seconds; a phone that
   stops checking in drops out, and if it was the host the next player takes over. */
const MM_MAX = 4, MM_WAIT = 20000, MM_FULL_WAIT = 3000, MM_STALE = 7000;
const lobbies = new Map();
let lobbyN = 0;
function mmPrune(L) {
  const t = now();
  L.members = L.members.filter(m => t - m.seen < MM_STALE);
  if (!L.members.length) { lobbies.delete(L.id); return null; }
  if (!L.members.some(m => m.pid === L.host)) { L.host = L.members[0].pid; L.code = null; }   // host left: next one hosts a new room
  if (L.members.length < 2) L.startAt = null;
  else if (!L.startAt) L.startAt = t + MM_WAIT;
  if (L.members.length >= MM_MAX) L.startAt = Math.min(L.startAt, t + MM_FULL_WAIT);
  return L;
}
function mmView(L, pid) {
  return { lobby: L.id, host: L.host === pid, code: L.code, startIn: L.startAt ? Math.max(0, L.startAt - now()) : null, max: MM_MAX,
    players: L.members.map(m => ({ name: m.name, color: m.color, you: m.pid === pid, host: m.pid === L.host })) };
}
function mmFind(pid) { for (const L of lobbies.values()) if (L.members.some(m => m.pid === pid)) return L; return null; }
setInterval(() => { for (const L of [...lobbies.values()]) mmPrune(L); }, 5000).unref();

app.post('/api/mm/join', (req, res) => {
  const p = auth(req, res); if (!p) return;
  const b = req.body || {}, name = cleanName(b.name) || p.claim_name || 'Player', color = /^#[0-9a-f]{6}$/i.test(b.color || '') ? b.color : '#e74c3c';
  let L = mmFind(p.id);
  if (L) { const m = L.members.find(x => x.pid === p.id); m.seen = now(); m.name = badName(name) ? 'Player' : name; m.color = color; }
  else {
    for (const c of lobbies.values()) if (!c.started && mmPrune(c) && c.members.length < MM_MAX) { L = c; break; }
    if (!L) { L = { id: 'L' + (++lobbyN), members: [], host: p.id, code: null, startAt: null, started: false }; lobbies.set(L.id, L); }
    L.members.push({ pid: p.id, name: badName(name) ? 'Player' : name, color, seen: now() });
  }
  res.json(mmView(mmPrune(L), p.id));
});
app.post('/api/mm/poll', (req, res) => {
  const p = auth(req, res); if (!p) return;
  const L = lobbies.get(String((req.body || {}).lobby || ''));
  const m = L && L.members.find(x => x.pid === p.id);
  if (!m) return res.json({ gone: true });
  m.seen = now();
  const b = req.body || {};
  if (L.host === p.id && typeof b.code === 'string' && /^[A-Z]{4}$/.test(b.code)) L.code = b.code;   // the host's game room
  if (L.host === p.id && b.started) { L.started = true; lobbies.delete(L.id); return res.json({ started: true }); }
  const v = mmPrune(L); res.json(v ? mmView(v, p.id) : { gone: true });
});
app.post('/api/mm/leave', (req, res) => {
  const p = auth(req, res); if (!p) return;
  const L = mmFind(p.id);
  if (L) { L.members = L.members.filter(m => m.pid !== p.id); mmPrune(L); }
  res.json({ ok: true });
});
// for the start screen: how many people are waiting in a lobby right now
app.get('/api/mm/status', (req, res) => {
  let waiting = 0; for (const L of [...lobbies.values()]) { const v = !L.started && mmPrune(L); if (v) waiting += v.members.length; }
  res.json({ waiting });
});

/* ---------------- the game files ---------------- */
// Only the game itself is served, never the server folder, the git folder or the data.
const BLOCK = /^\/(server|\.git|node_modules|data|backups|logs)(\/|$)|\/\.[^/]/i;
app.use((req, res, next) => (BLOCK.test(req.path) ? res.status(404).end() : next()));
app.use(express.static(GAME_DIR, {
  index: 'index.html', dotfiles: 'ignore',
  setHeaders(res, file) {
    // Pages and version.json are always checked, so a new version shows at once. Files asked for with ?v=N
    // (game.js, game.css...) never change under that address, so phones keep them for a year; the vendored
    // libraries (three.js, Rapier, 2.8 MB) are fixed versions, kept 30 days; pictures and fonts a day.
    if (/\.(html|json)$/.test(file)) res.set('Cache-Control', 'no-cache');
    else if (/[?&]v=\d/.test(res.req.originalUrl)) res.set('Cache-Control', 'public, max-age=31536000, immutable');
    else if (/[\\/]vendor[\\/]/.test(file)) res.set('Cache-Control', 'public, max-age=2592000');
    else res.set('Cache-Control', 'public, max-age=86400');
  },
}));

const server = http.createServer(app);
app.use('/peerjs', ExpressPeerServer(server, { path: '/', proxied: true, allow_discovery: false, alive_timeout: 60000 }));

server.listen(PORT, HOST, () => console.log(`[${new Date().toISOString()}] Gobble Town server on http://${HOST}:${PORT}  game=${GAME_DIR}  data=${DATA_DIR}`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { server.close(); try { db.close(); } catch (e) {} process.exit(0); });
