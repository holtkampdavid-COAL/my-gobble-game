// Multiplayer link between phones: one phone hosts a room with a 4-letter code, up to 3 others join.
// Phones talk directly to each other (WebRTC). The free PeerJS service only helps them find each other.
// Phones on different networks (two cell plans, home Wi-Fi vs. cell) often can't reach each other
// directly, so the connection can also go through free relay (TURN) servers, including over port 443.
const PREFIX = 'gobbletown-v1-';
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';   // no I, L or O so codes are easy to read out loud
export const MAX_GUESTS = 3;

// Open Relay's public "static auth" TURN service: credentials are made from its published shared secret.
async function openRelay() {
  const enc = new TextEncoder(), user = Math.floor(Date.now() / 1000) + 24 * 3600 + ':gobbletown';
  const key = await crypto.subtle.importKey('raw', enc.encode('openrelayprojectsecret'), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(user)));
  return { urls: ['turn:staticauth.openrelay.metered.ca:80', 'turn:staticauth.openrelay.metered.ca:443?transport=tcp', 'turns:staticauth.openrelay.metered.ca:443'],
    username: user, credential: btoa(String.fromCharCode(...sig)) };
}
let ICE = null;
async function iceServers() {
  if (ICE) return ICE;
  ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }];
  try { ICE.push(await openRelay()); } catch (e) {}
  return ICE;
}
// When the game is served from the Gobble Town home server, phones find each other through its own
// PeerJS service (at /peerjs) instead of the free public one.
let OWN = null;
export function useOwnPeerServer(path) { OWN = path; }
async function peerOptions() {
  const config = { iceServers: await iceServers() };
  // ?peer=host:port points at a self-run PeerJS server (used for local testing)
  const custom = new URLSearchParams(location.search).get('peer');
  if (!custom && OWN) {
    const secure = location.protocol === 'https:';
    return { host: location.hostname, port: +location.port || (secure ? 443 : 80), path: new URL(OWN, location.href).pathname, secure, debug: 1, config };
  }
  if (!custom) return { debug: 1, config };
  const [host, port] = custom.split(':');
  return { host, port: +port || 9000, path: '/', secure: location.protocol === 'https:', debug: 1, config };
}
const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = s => (s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

export class Net {
  constructor() { this.peer = null; this.conns = new Map(); this.hostConn = null; this.isHost = false; this.me = null; this.code = null; this.h = {}; this.closed = false; }
  on(ev, fn) { this.h[ev] = fn; return this; }
  emit(ev, ...a) { if (!this.closed && this.h[ev]) this.h[ev](...a); }

  async host() {
    const opts = await peerOptions();
    return new Promise((resolve, reject) => {
      const attempt = n => {
        const code = newCode(), p = new window.Peer(PREFIX + code, opts);
        let opened = false;
        p.on('open', () => {
          opened = true; this.peer = p; this.isHost = true; this.me = 'host'; this.code = code;
          p.on('connection', c => this.accept(c));
          resolve(code);
        });
        p.on('error', e => {
          if (!opened && e.type === 'unavailable-id' && n < 6) { p.destroy(); attempt(n + 1); }
          else if (!opened) { p.destroy(); reject(e); }
          else this.emit('error', e);
        });
        p.on('disconnected', () => { if (!this.closed) try { p.reconnect(); } catch (e) {} });
      };
      attempt(0);
    });
  }
  accept(c) {
    c.on('open', () => {
      if (this.conns.size >= MAX_GUESTS) { c.send({ t: 'full' }); setTimeout(() => c.close(), 300); return; }
      this.conns.set(c.peer, c);
    });
    c.on('data', d => { if (this.conns.has(c.peer)) this.emit('msg', d, c.peer); });
    const gone = () => { if (this.conns.delete(c.peer)) this.emit('leave', c.peer); };
    c.on('close', gone); c.on('error', gone);
  }

  async join(code) {
    const opts = await peerOptions();
    return new Promise((resolve, reject) => {
      const p = new window.Peer(opts);
      let done = false;
      const fail = msg => { if (done) return; done = true; clearTimeout(timer); p.destroy(); reject(new Error(msg)); };
      const timer = setTimeout(() => fail('Could not reach that game. Check the code and try again.'), 25000);
      p.on('error', e => {
        if (!done) fail(e.type === 'peer-unavailable' ? 'No game with code ' + code + '. Check the code on the host phone.' : 'Could not connect (' + e.type + ').');
        else this.emit('error', e);
      });
      p.on('open', id => {
        const c = p.connect(PREFIX + code, { reliable: true, serialization: 'json' });
        c.on('open', () => {
          if (done) return; done = true; clearTimeout(timer);
          this.peer = p; this.hostConn = c; this.me = id; this.code = code;
          c.on('data', d => this.emit('msg', d, 'host'));
          resolve(id);
        });
        c.on('close', () => this.emit('lost'));
        c.on('error', () => this.emit('lost'));
      });
    });
  }

  // guest -> host
  toHost(m) { if (this.hostConn && this.hostConn.open) this.hostConn.send(m); }
  // host -> one guest / every guest
  to(id, m) { const c = this.conns.get(id); if (c && c.open) c.send(m); }
  all(m, except) { for (const [id, c] of this.conns) if (id !== except && c.open) c.send(m); }
  kick(id) { const c = this.conns.get(id); if (c) { this.conns.delete(id); try { c.close(); } catch (e) {} } }

  close() {
    this.closed = true;
    try { for (const c of this.conns.values()) c.close(); if (this.hostConn) this.hostConn.close(); } catch (e) {}
    try { if (this.peer) this.peer.destroy(); } catch (e) {}
    this.conns.clear(); this.peer = null; this.hostConn = null;
  }
}
