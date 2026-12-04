// Multiplayer link between phones: one phone hosts a room with a 4-letter code, up to 3 others join.
// Phones talk directly to each other (WebRTC). The free PeerJS service only helps them find each other.
const PREFIX = 'gobbletown-v1-';
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';   // no I, L or O so codes are easy to read out loud
export const MAX_GUESTS = 3;

function peerOptions() {
  // ?peer=host:port points at a self-run PeerJS server (used for local testing)
  const custom = new URLSearchParams(location.search).get('peer');
  if (!custom) return { debug: 1 };
  const [host, port] = custom.split(':');
  return { host, port: +port || 9000, path: '/', secure: location.protocol === 'https:', debug: 1 };
}
const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = s => (s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

export class Net {
  constructor() { this.peer = null; this.conns = new Map(); this.hostConn = null; this.isHost = false; this.me = null; this.code = null; this.h = {}; this.closed = false; }
  on(ev, fn) { this.h[ev] = fn; return this; }
  emit(ev, ...a) { if (!this.closed && this.h[ev]) this.h[ev](...a); }

  host() {
    return new Promise((resolve, reject) => {
      const attempt = n => {
        const code = newCode(), p = new window.Peer(PREFIX + code, peerOptions());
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

  join(code) {
    return new Promise((resolve, reject) => {
      const p = new window.Peer(peerOptions());
      let done = false;
      const fail = msg => { if (done) return; done = true; clearTimeout(timer); p.destroy(); reject(new Error(msg)); };
      const timer = setTimeout(() => fail('Could not reach that game. Check the code and that you are on the same Wi-Fi.'), 15000);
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
