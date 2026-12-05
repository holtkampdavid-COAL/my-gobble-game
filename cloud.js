// Saves progress and scores on the Gobble Town home server, when the game is served from it.
// Each phone gets a secret player token (kept in localStorage) the first time it visits, so a returning
// phone is recognized without signing in. A name + 4-digit PIN brings the same progress to another phone.
// Anywhere else (GitHub Pages, a plain local web server) the game finds no server and just saves on the phone.
const KEY = 'gobbleToken';
let token = null; try { token = localStorage.getItem(KEY); } catch (e) {}

async function call(method, path, body) {
  const r = await fetch('api/' + path, { method, cache: 'no-store',
    headers: Object.assign({ 'content-type': 'application/json' }, token ? { 'x-gobble-token': token } : {}),
    body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'The game server had a problem. Try again.'); e.status = r.status; e.data = j; throw e; }
  return j;
}
function keep(t) { if (!t) return; token = t; try { localStorage.setItem(KEY, t); } catch (e) {} }

export const Cloud = {
  on: false,       // true once the home server answered
  player: null,    // { name, claimed, games, wins, profile, best }

  // Finds the server and says hello with this phone's progress. Resolves to the merged profile, or null when offline.
  async start(profile) {
    try {
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 4000);
      const r = await fetch('api/health', { cache: 'no-store', signal: ctl.signal }); clearTimeout(tm);
      const j = r.ok ? await r.json() : null; if (!j || j.server !== 'gobbletown') return null;
      this.on = true;
      let p;
      try { p = await call('POST', 'hello', { profile }); }
      catch (e) { if (e.status !== 401) throw e; token = null; p = await call('POST', 'hello', { profile }); }
      keep(p.token); this.player = p; return p.profile;
    } catch (e) { return null; }
  },
  // Sends the latest progress (called a moment after anything changes). Resolves to the merged profile.
  async save(profile) {
    if (!this.on || !token) return null;
    try { const j = await call('PUT', 'profile', { profile }); if (this.player) this.player.profile = j.profile; return j.profile; } catch (e) { return null; }
  },
  async score(s) { if (this.on && token) try { await call('POST', 'score', s); } catch (e) {} },
  // The last answers are kept so the boards can show at once while a fresh copy loads.
  lastTop: null, lastLeaders: null,
  async top() { return this.lastTop = await call('GET', 'top'); },
  async leaders() { return this.lastLeaders = await call('GET', 'leaders'); },
  async refresh(profile) { const p = await call('POST', 'hello', { profile }); this.player = p; return p; },
  async setName(name, pin, check) { const p = await call('POST', 'name', { name, pin, check: !!check }); this.player = Object.assign(this.player || {}, p); return p; },
  // multiplayer lobby
  async mmJoin(name, color) { return call('POST', 'mm/join', { name, color }); },
  async mmPoll(lobby, extra) { return call('POST', 'mm/poll', Object.assign({ lobby }, extra || {})); },
  async mmLeave() { try { await call('POST', 'mm/leave', {}); } catch (e) {} },
  async mmStatus() { return call('GET', 'mm/status'); },
  async claim(name, pin) { const p = await call('POST', 'claim', { name, pin }); this.player = Object.assign(this.player || {}, p); return p; },
  async restore(name, pin, profile) { const p = await call('POST', 'restore', { name, pin, profile }); keep(p.token); this.player = p; return p.profile; },
};
