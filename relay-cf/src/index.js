// Ultimo Turno co-op relay (protocol UT/2.0/5) on Cloudflare Workers.
// A 1:1 port of relay/server.py: one Durable Object holds every room, exactly
// like the single Python process. The Worker in front is stateless.
// Contract: docs/V2_0.md §1. Nothing here logs message contents or addresses.
import { DurableObject } from 'cloudflare:workers';
import { quotaText, nextReset, isQuotaFailure } from './quota.js';

const ORIGIN = 'https://appassets.androidplatform.net';
const PROTOCOL = 'UT/2.0/5';
const MAX_MESSAGE = 131072;
const MAX_PEERS = 128;
const MAX_ROOMS = 128;
const MAX_PER_IP = 16;
const ATTEMPTS_PER_MINUTE = 20;
const ATTEMPT_WINDOW_SECONDS = 60;
const MAX_TRACKED_IPS = 4096;
const WAIT_SECONDS = 600;
const HELLO_SECONDS = 8;
// Clients ping every 2 s, so 150 s of silence only happens to a dead socket.
const IDLE_SECONDS = 150;
const REJOIN_SECONDS = 90;
// A phone frozen in the background during an acknowledged pause keeps its seat.
const PAUSED_REJOIN_SECONDS = 600;
// Cloudflare closes WebSockets that carry no traffic; Durable Objects cannot
// send protocol pings, so waiting hosts and barriers get an application event.
const KEEPALIVE_SECONDS = 40;
const MESSAGES_PER_SECOND = 64;
const BYTES_PER_SECOND = 4 * 1024 * 1024;
const MESSAGE_BURST = 256;
const BYTE_BURST = 6 * 1024 * 1024;
// No bufferedAmount on server-side sockets: count the bytes sent to a seat
// since it last spoke. A silent reader past this point loses samples only.
const SAMPLE_SILENCE_BYTES = 262144;
// Free plan: 100,000 Durable Object requests per UTC day. New rooms stop a
// little earlier so that games already running are not cut in half.
const SOFT_DAILY_LIMIT = 92000;
const USAGE_FLUSH = 500;

const T = {
  attempts: 'Troppi tentativi. Riprova tra un minuto.',
  busy: 'Server occupato. Riprova più tardi.',
  timeout: 'Richiesta scaduta. Riprova.',
  invalid: 'Richiesta non valida. Controlla il codice e la versione del gioco.',
  missing: 'Stanza inesistente o scaduta. Verifica il codice.',
  expired: 'Stanza scaduta. Creane una nuova.',
  taken: 'Stanza già occupata.',
  noRejoin: 'Rientro non disponibile. Crea una nuova stanza.',
  rejoinExpired: 'Tempo di rientro scaduto. Crea una nuova stanza.',
  wait: 'Attendi il secondo giocatore.',
  badCoop: 'Messaggio co-op non valido.',
  left: 'Il compagno ha lasciato la stanza.',
};
const ROLES = ['host', 'guest'];
const BIT = { host: 1, guest: 2 };
const OTHER = { host: 'guest', guest: 'host' };

function text(status, body, extra) {
  return new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8', ...extra } });
}

function quotaFrame(now) {
  return { event: 'error', message: quotaText(now), quota: true, reset: nextReset(now) };
}

// Refuse from the Worker itself, when the Durable Object cannot be reached.
function refuseFromWorker(frame) {
  const pair = new WebSocketPair();
  const client = pair[0], server = pair[1];
  server.accept();
  server.send(JSON.stringify(frame));
  server.close(1008, '');
  return new Response(null, { status: 101, webSocket: client });
}

export default {
  async fetch(request, env) {
    const hooks = env.TEST_HOOKS === '1';
    const raw = request.url;
    const url = new URL(raw);
    if (url.pathname === '/healthz' && raw.indexOf('?') < 0) return text(200, 'ok\n');
    if (hooks && url.pathname === '/__quota') {
      return text(200, quotaText(Number(url.searchParams.get('t')) || Date.now()));
    }
    const stub = () => env.RELAY.get(env.RELAY.idFromName('relay-v1'), { locationHint: 'weur' });
    if (hooks && url.pathname === '/__stats') return stub().fetch('https://relay/__stats');
    if (url.pathname !== '/room' || raw.indexOf('?') >= 0) return text(404, 'Percorso non disponibile.\n');
    const origin = request.headers.get('Origin');
    if (origin !== null && origin !== ORIGIN) return text(403, 'Origine non consentita.\n');
    if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') {
      return text(426, 'Upgrade richiesto.\n', { Upgrade: 'websocket' });
    }
    if (env.TEST_FORCE_QUOTA === '1') return refuseFromWorker(quotaFrame(Date.now()));
    // CF-Connecting-IP is set by Cloudflare's edge and cannot be forged.
    let peer = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
    if (hooks && request.headers.get('X-Test-Peer')) peer = request.headers.get('X-Test-Peer');
    const headers = new Headers(request.headers);
    headers.delete('X-UT-Peer');
    headers.set('X-UT-Peer', peer);
    let failure = null;
    try {
      const res = await stub().fetch(new Request(request, { headers }));
      if (res.status < 500 || res.webSocket) return res;
      failure = await res.text().catch(() => String(res.status));
    } catch (e) {
      failure = String((e && e.message) || e);
    }
    console.error('relay: Durable Object non raggiungibile', failure.slice(0, 200));
    if (isQuotaFailure(failure)) return refuseFromWorker(quotaFrame(Date.now()));
    return refuseFromWorker({ event: 'error', message: T.busy, retry: true });
  },
};

// IPv4 as is; IPv6 by /64, the block a phone receives and may rotate inside.
function ipKey(value) {
  let ip = String(value).trim().toLowerCase();
  if (ip.indexOf(':') < 0) return ip;
  if (ip.startsWith('::ffff:') && ip.indexOf('.') > 0) return ip.slice(7);
  const zone = ip.indexOf('%');
  if (zone >= 0) ip = ip.slice(0, zone);
  const halves = ip.split('::');
  const head = halves[0] ? halves[0].split(':') : [];
  const tail = halves.length > 1 && halves[1] ? halves[1].split(':') : [];
  const groups = halves.length > 1 ? head.concat(new Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), tail) : head;
  return groups.slice(0, 4).map(g => (parseInt(g, 16) || 0).toString(16)).join(':') + '::/64';
}

function isInt(v) {
  return typeof v === 'number' && Number.isInteger(v);
}

function plain(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function command(raw) {
  if (typeof raw !== 'string' || raw.length > 512) return null;
  let data;
  try { data = JSON.parse(raw); } catch (_) { return null; }
  if (!plain(data) || !isInt(data.version)) return null;
  const size = Object.keys(data).length;
  if (data.version === 1 && data.action === 'create' && size === 2) return data;
  if (typeof data.code !== 'string' || !/^[0-9]{8}$/.test(data.code)) return null;
  if (data.version === 1 && data.action === 'join' && size === 3) return data;
  if (data.version === 2 && data.action === 'resume' && size === 5 && (data.role === 'host' || data.role === 'guest') &&
      typeof data.ticket === 'string' && /^[0-9a-f]{64}$/.test(data.ticket)) return data;
  return null;
}

function modernHello(raw) {
  if (raw.length > 256 || !raw.startsWith('["hello",')) return false;
  try {
    const m = JSON.parse(raw);
    return Array.isArray(m) && m.length === 3 && Array.isArray(m[2]) && m[2][0] === PROTOCOL;
  } catch (_) {
    return false;
  }
}

// The host's reliable ["pause", seq, on, round, rel] control, or null.
function pauseState(raw) {
  if (raw.length > 128 || !raw.startsWith('["pause",')) return null;
  try {
    const m = JSON.parse(raw);
    if (Array.isArray(m) && m.length === 5 && typeof m[2] === 'boolean') return m[2];
  } catch (_) {}
  return null;
}

function isSample(raw) {
  return raw.startsWith('["frame",') || raw.startsWith('["input",');
}

// UTF-8 size without allocating; stops counting once past the cap.
function utf8Length(raw) {
  const n = raw.length;
  if (n * 3 <= MAX_MESSAGE) {
    let bytes = 0;
    for (let i = 0; i < n; i++) {
      const c = raw.charCodeAt(i);
      if (c < 0x80) bytes += 1;
      else if (c < 0x800) bytes += 2;
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < n) { const d = raw.charCodeAt(i + 1); if (d >= 0xdc00 && d <= 0xdfff) { bytes += 4; i++; } else bytes += 3; }
      else bytes += 3;
    }
    return bytes;
  }
  if (n > MAX_MESSAGE) return n;
  let bytes = 0;
  for (let i = 0; i < n && bytes <= MAX_MESSAGE; i++) {
    const c = raw.charCodeAt(i);
    if (c < 0x80) bytes += 1;
    else if (c < 0x800) bytes += 2;
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < n) { const d = raw.charCodeAt(i + 1); if (d >= 0xdc00 && d <= 0xdfff) { bytes += 4; i++; } else bytes += 3; }
    else bytes += 3;
  }
  return bytes;
}

const random32 = new Uint32Array(1);
function roomCode() {
  // Reject above the largest multiple of 1e8 below 2^32: no modulo bias.
  for (;;) {
    crypto.getRandomValues(random32);
    if (random32[0] < 4200000000) return String(random32[0] % 100000000).padStart(8, '0');
  }
}

function token() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let out = '';
  for (let i = 0; i < 32; i++) out += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
  return out;
}

const encoder = new TextEncoder();
function sameTicket(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== 64 || b.length !== 64) return false;
  return crypto.subtle.timingSafeEqual(encoder.encode(a), encoder.encode(b));
}

// Bound a mobile network's catch-up burst without raising sustained rates.
class TrafficBudget {
  constructor(now) {
    this.updated = now;
    this.messages = MESSAGE_BURST;
    this.octets = BYTE_BURST;
  }

  take(size, now, scale) {
    const elapsed = Math.max(0, now - this.updated) / 1000 / scale;
    this.updated = now;
    this.messages = Math.min(MESSAGE_BURST, this.messages + elapsed * MESSAGES_PER_SECOND);
    this.octets = Math.min(BYTE_BURST, this.octets + elapsed * BYTES_PER_SECOND);
    if (this.messages < 1 || this.octets < size) return false;
    this.messages -= 1;
    this.octets -= size;
    return true;
  }
}

function newRoom(code, now) {
  return {
    code, pending: true, closed: false, paused: false,
    sockets: { host: null, guest: null },
    tickets: { host: null, guest: null }, hasTickets: false,
    modern: 0, generation: 0, ack: 0, deadline: 0,
    // In memory only: a full budget, silence counters and liveness after a wake.
    traffic: { host: new TrafficBudget(now), guest: new TrafficBudget(now) },
    quiet: { host: 0, guest: 0 },
    seen: { host: now, guest: now },
    keepAt: 0,
  };
}

function open(ws) {
  return ws !== null && ws.readyState === 1;
}

function send(ws, data) {
  try {
    ws.send(data);
    return true;
  } catch (_) {
    return false;
  }
}

function event(ws, frame) {
  return send(ws, JSON.stringify(frame));
}

export class Relay extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.scale = Math.min(1, Math.max(0.001, Number(env.TIME_SCALE) || 1));
    this.softLimit = Number(env.SOFT_DAILY_LIMIT) > 0 ? Number(env.SOFT_DAILY_LIMIT) : SOFT_DAILY_LIMIT;
    this.hooks = env.TEST_HOOKS === '1';
    this.rooms = new Map();
    this.meta = new Map();
    this.peers = new Map();
    this.total = 0;
    this.attempts = new Map();
    this.cleanup = 0;
    this.sid = 0;
    this.day = 0;
    this.used = 0;
    this.unsaved = 0;
    this.ticks = 0;
    this.alarmAt = null;
    this.boot = token().slice(0, 12);
    this.sql = ctx.storage.sql;
    ctx.blockConcurrencyWhile(async () => this.load());
  }

  seconds(value) {
    return value * 1000 * this.scale;
  }

  // ---------------------------------------------------------------- storage
  load() {
    const now = Date.now();
    this.sql.exec(`CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, pending INTEGER NOT NULL, host_ticket TEXT,
      guest_ticket TEXT, deadline REAL NOT NULL, generation INTEGER NOT NULL, ack INTEGER NOT NULL, paused INTEGER NOT NULL,
      modern INTEGER NOT NULL)`);
    this.sql.exec('CREATE TABLE IF NOT EXISTS usage(day TEXT PRIMARY KEY, count INTEGER NOT NULL)');
    this.day = Math.floor(now / 86400000);
    const today = String(this.day);
    this.sql.exec('DELETE FROM usage WHERE day <> ?', today);
    for (const row of this.sql.exec('SELECT count FROM usage WHERE day = ?', today)) this.used = Number(row.count) || 0;
    for (const row of this.sql.exec('SELECT * FROM rooms')) {
      const room = newRoom(row.code, now);
      room.pending = !!row.pending;
      room.tickets.host = row.host_ticket || null;
      room.tickets.guest = row.guest_ticket || null;
      room.hasTickets = !!(room.tickets.host && room.tickets.guest);
      room.deadline = Number(row.deadline) || 0;
      room.generation = Number(row.generation) || 0;
      room.ack = Number(row.ack) || 0;
      room.paused = !!row.paused;
      room.modern = Number(row.modern) || 0;
      room.keepAt = now + this.seconds(KEEPALIVE_SECONDS);
      this.rooms.set(room.code, room);
    }
    // Sockets survive hibernation; their attachments say where they belong.
    for (const ws of this.ctx.getWebSockets()) {
      let m = null;
      try { m = ws.deserializeAttachment(); } catch (_) {}
      if (!m || m.phase === 'done') continue;
      this.sid = Math.max(this.sid, Number(m.sid) || 0);
      this.meta.set(ws, m);
      this.addPeer(m.addr);
      if (m.phase !== 'room') continue;
      const room = this.rooms.get(m.code);
      if (!room || room.sockets[m.role]) {
        this.closeSocket(ws, 1000);
        continue;
      }
      room.sockets[m.role] = ws;
    }
    // A seat without a socket and without a recorded outage: the socket was
    // lost while the object was away. Treat it as a departure now.
    for (const room of [...this.rooms.values()]) {
      if (room.pending) {
        if (!room.sockets.host) this.end(room, null);
      } else if (!room.deadline) {
        for (const role of ROLES) if (!room.closed && !room.sockets[role]) this.detach(room, role);
      }
    }
    this.arm(now);
  }

  save(room) {
    this.sql.exec(`INSERT OR REPLACE INTO rooms(code, pending, host_ticket, guest_ticket, deadline, generation, ack, paused, modern)
      VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)`, room.code, room.pending ? 1 : 0, room.tickets.host, room.tickets.guest, room.deadline,
    room.generation, room.ack, room.paused ? 1 : 0, room.modern);
  }

  // Estimated Durable Object requests of the UTC day: 1 per upgrade,
  // 1 per 20 incoming WebSocket messages, 1 per alarm.
  count(n, now) {
    const day = Math.floor(now / 86400000);
    if (day !== this.day) {
      this.day = day;
      this.used = 0;
      this.unsaved = USAGE_FLUSH;
      this.sql.exec('DELETE FROM usage');
    }
    this.used += n;
    this.unsaved += n;
    if (this.unsaved >= USAGE_FLUSH) this.flush();
  }

  flush() {
    if (!this.unsaved) return;
    this.unsaved = 0;
    this.sql.exec('INSERT OR REPLACE INTO usage(day, count) VALUES(?, ?)', String(this.day), this.used);
  }

  // ---------------------------------------------------------------- peers
  addPeer(addr) {
    this.total++;
    this.peers.set(addr, (this.peers.get(addr) || 0) + 1);
  }

  // The session of this socket is over: free its peer slot exactly once.
  finish(ws) {
    const m = this.meta.get(ws);
    if (!m) return;
    this.meta.delete(ws);
    this.total--;
    const left = (this.peers.get(m.addr) || 1) - 1;
    if (left) this.peers.set(m.addr, left);
    else this.peers.delete(m.addr);
    m.phase = 'done';
    try { ws.serializeAttachment(m); } catch (_) {}
  }

  closeSocket(ws, code) {
    this.finish(ws);
    try { ws.close(code, ''); } catch (_) {}
  }

  refuse(ws, message, retry) {
    event(ws, retry ? { event: 'error', message, retry: true } : { event: 'error', message });
    this.closeSocket(ws, 1008);
  }

  refuseQuota(ws, now) {
    event(ws, quotaFrame(now));
    this.closeSocket(ws, 1008);
  }

  admit(addr, now) {
    const window = this.seconds(ATTEMPT_WINDOW_SECONDS);
    if (now >= this.cleanup) {
      for (const [ip, times] of this.attempts) if (times[times.length - 1] <= now - window) this.attempts.delete(ip);
      this.cleanup = now + window;
    }
    let times = this.attempts.get(addr);
    if (!times && this.attempts.size >= MAX_TRACKED_IPS) return false;
    times = times ? times.filter(t => t > now - window) : [];
    if (times.length >= ATTEMPTS_PER_MINUTE) {
      this.attempts.set(addr, times);
      return false;
    }
    times.push(now);
    this.attempts.set(addr, times);
    return true;
  }

  // ---------------------------------------------------------------- entry
  async fetch(request) {
    const now = Date.now();
    if (this.hooks && new URL(request.url).pathname === '/__stats') {
      const rooms = [];
      for (const room of this.rooms.values()) {
        rooms.push({ code: room.code, pending: room.pending, deadline: room.deadline, generation: room.generation,
          paused: room.paused, tickets: room.hasTickets, host: !!room.sockets.host, guest: !!room.sockets.guest });
      }
      return Response.json({ boot: this.boot, rooms, peers: this.total, used: this.used, ips: [...this.attempts.keys()] });
    }
    this.count(1, now);
    const addr = ipKey(request.headers.get('X-UT-Peer') || '0.0.0.0');
    const pair = new WebSocketPair();
    const client = pair[0], server = pair[1];
    // Like Python: accept, then refuse with a message and close 1008. A
    // refused socket never becomes a session, so it is not hibernatable.
    let refusal = null;
    if (!this.admit(addr, now)) refusal = T.attempts;
    else if (this.total >= MAX_PEERS || (this.peers.get(addr) || 0) >= MAX_PER_IP) refusal = T.busy;
    if (refusal) {
      server.accept();
      event(server, { event: 'error', message: refusal, retry: true });
      server.close(1008, '');
      return new Response(null, { status: 101, webSocket: client });
    }
    this.ctx.acceptWebSocket(server);
    const m = { sid: ++this.sid, addr, t0: now, phase: 'hello', role: null, code: null };
    server.serializeAttachment(m);
    this.meta.set(server, m);
    this.addPeer(addr);
    this.arm(now);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, message) {
    const m = this.meta.get(ws);
    if (!m) return;
    const now = Date.now();
    if (++this.ticks >= 20) {
      this.ticks = 0;
      this.count(1, now);
    }
    const textual = typeof message === 'string';
    const bytes = textual ? utf8Length(message) : message.byteLength;
    if (m.phase === 'hello') return this.first(ws, m, message, textual, bytes, now);
    const room = this.rooms.get(m.code);
    if (!room || room.closed || room.sockets[m.role] !== ws) return;
    const role = m.role;
    if (bytes > MAX_MESSAGE) return this.fault(room, role, ws, 1009);
    if (!textual || !message.length) return this.fault(room, role, ws, 1003);
    room.seen[role] = now;
    room.quiet[role] = 0;
    if (!room.traffic[role].take(bytes, now, this.scale)) return this.fault(room, role, ws, 1008);
    this.dispatch(room, role, ws, message, bytes, now);
  }

  webSocketClose(ws, code) {
    // Complete the closing handshake, echoing the client's code like Python.
    const valid = code >= 1000 && code < 5000 && code !== 1004 && code !== 1005 && code !== 1006 && code !== 1015;
    try { ws.close(valid ? code : 1000, ''); } catch (_) {}
    this.lost(ws);
  }

  webSocketError(ws) {
    this.lost(ws);
  }

  lost(ws) {
    const m = this.meta.get(ws);
    if (!m) return;
    const room = m.phase === 'room' ? this.rooms.get(m.code) : null;
    const role = m.role;
    this.finish(ws);
    if (room) this.depart(room, role, ws);
    this.arm(Date.now());
  }

  // A seat broke a rule: its socket goes, the seat is reserved or the room ends.
  fault(room, role, ws, code) {
    this.depart(room, role, ws);
    this.closeSocket(ws, code);
    this.arm(Date.now());
  }

  first(ws, m, message, textual, bytes, now) {
    if (bytes > MAX_MESSAGE) return this.closeSocket(ws, 1009);
    const action = textual ? command(message) : null;
    if (!action) return this.refuse(ws, T.invalid, false);
    if (action.action === 'create') {
      if (this.used > this.softLimit) return this.refuseQuota(ws, now);
      if (this.rooms.size >= MAX_ROOMS) return this.refuse(ws, T.busy, false);
      let code;
      do code = roomCode(); while (this.rooms.has(code));
      const room = newRoom(code, now);
      room.sockets.host = ws;
      room.deadline = now + this.seconds(WAIT_SECONDS);
      room.keepAt = now + this.seconds(KEEPALIVE_SECONDS);
      this.rooms.set(code, room);
      this.seat(ws, m, 'host', code);
      this.save(room);
      event(ws, { event: 'waiting', code });
      this.arm(now);
      return;
    }
    if (action.action === 'join' && this.used > this.softLimit) return this.refuseQuota(ws, now);
    const room = this.rooms.get(action.code);
    if (!room || room.closed) return this.refuse(ws, T.missing, false);
    if (action.action === 'join') this.join(room, ws, m, now);
    else this.resume(room, ws, m, action.role, action.ticket, now);
    this.arm(now);
  }

  seat(ws, m, role, code) {
    m.phase = 'room';
    m.role = role;
    m.code = code;
    ws.serializeAttachment(m);
  }

  join(room, ws, m, now) {
    if (!room.pending) return this.refuse(ws, T.taken, false);
    const host = room.sockets.host;
    if (!open(host)) return this.refuse(ws, T.expired, false);
    room.deadline = 0;
    room.pending = false;
    room.sockets.guest = ws;
    room.seen.host = room.seen.guest = now;
    this.seat(ws, m, 'guest', room.code);
    this.save(room);
    event(host, { event: 'connected', role: 'host' });
    event(ws, { event: 'connected', role: 'guest' });
  }

  resume(room, ws, m, role, ticket, now) {
    if (!sameTicket(ticket, room.tickets[role]) || (room.deadline && now >= room.deadline)) {
      return this.refuse(ws, T.noRejoin, false);
    }
    // A half-open socket may still exist when a phone changes networks.
    const previous = room.sockets[role];
    room.sockets[role] = ws;
    room.seen[role] = now;
    room.quiet[role] = 0;
    this.seat(ws, m, role, room.code);
    if (previous) this.closeSocket(previous, 1000);
    this.suspend(room, now);
  }

  suspend(room, now) {
    // Repeated drops during a barrier cannot extend the original reservation.
    if (!room.deadline) room.deadline = now + this.seconds(room.paused ? PAUSED_REJOIN_SECONDS : REJOIN_SECONDS);
    room.ack = 0;
    room.generation++;
    room.keepAt = now + this.seconds(KEEPALIVE_SECONDS);
    this.save(room);
    this.barrier(room, now);
    this.arm(now);
  }

  // sync to both seats when both are connected, otherwise reconnecting to the
  // survivor. Also the barrier keepalive: the client tolerates repeats.
  barrier(room, now) {
    const ms = Math.max(1, Math.floor(room.deadline - now));
    const both = open(room.sockets.host) && open(room.sockets.guest);
    let failed = null;
    for (const role of ROLES) {
      const ws = room.sockets[role];
      if (!open(ws)) continue;
      const ok = both ? event(ws, { event: 'sync', id: room.generation, ms }) : event(ws, { event: 'reconnecting', ms });
      if (!ok) failed = failed ? 'both' : role;
    }
    // A dead socket loses its seat; the reservation itself is not extended.
    if (failed) {
      for (const role of ROLES) {
        const ws = room.sockets[role];
        if (room.closed || !ws || (failed !== 'both' && failed !== role)) continue;
        this.closeSocket(ws, 1000);
        this.detach(room, role);
      }
    }
  }

  depart(room, role, ws) {
    if (room.closed || room.sockets[role] !== ws) return;
    this.detach(room, role);
  }

  detach(room, role) {
    room.sockets[role] = null;
    if (room.hasTickets) this.suspend(room, Date.now());
    else this.end(room, null);
  }

  end(room, reason) {
    if (room.closed) return;
    room.closed = true;
    this.rooms.delete(room.code);
    room.tickets.host = room.tickets.guest = null;
    room.hasTickets = false;
    this.sql.exec('DELETE FROM rooms WHERE code = ?', room.code);
    for (const role of ROLES) {
      const ws = room.sockets[role];
      if (!open(ws)) continue;
      if (reason) event(ws, { event: 'error', message: reason });
      this.closeSocket(ws, 1000);
    }
  }

  control(room, role, raw, now) {
    let request = null;
    if (raw.length <= 128) {
      try { request = JSON.parse(raw); } catch (_) {}
    }
    if (plain(request)) {
      const size = Object.keys(request).length;
      if (size === 1 && request.action === 'leave') return this.end(room, T.left);
      if (request.action === 'sync' && size === 2 && isInt(request.id) && request.id > 0 && request.id <= room.generation) {
        // A late answer to an older barrier, or one after the barrier lifted, is harmless.
        if (!room.deadline || request.id !== room.generation || now >= room.deadline) return;
        room.ack |= BIT[role];
        if (room.ack !== 3) return;
        // Only lift the barrier when both writes succeed.
        for (const seat of ROLES) {
          const ws = room.sockets[seat];
          if (!ws || !event(ws, { event: 'resumed' })) {
            if (ws) this.closeSocket(ws, 1000);
            this.detach(room, seat);
            return;
          }
        }
        room.deadline = 0;
        this.save(room);
        this.arm(now);
        return;
      }
    }
    this.end(room, T.badCoop);
  }

  dispatch(room, role, ws, raw, bytes, now) {
    if (room.pending) return this.end(room, T.wait);
    if (/^\s*\{/.test(raw)) {
      // Server events are always objects. Application frames are arrays.
      if (room.hasTickets) this.control(room, role, raw, now);
      else this.end(room, T.badCoop);
      return;
    }
    if (room.deadline) return;
    if (!room.hasTickets && modernHello(raw)) {
      room.modern |= BIT[role];
      if (room.modern === 3) {
        room.tickets.host = token();
        room.tickets.guest = token();
        room.hasTickets = true;
        this.save(room);
        for (const seat of ROLES) event(room.sockets[seat], { event: 'ticket', ticket: room.tickets[seat] });
      }
    }
    const other = OTHER[role];
    const destination = room.sockets[other];
    if (!destination) return;
    if (room.quiet[other] >= SAMPLE_SILENCE_BYTES && isSample(raw)) return;
    if (role === 'host') {
      const paused = pauseState(raw);
      if (paused !== null && paused !== room.paused) {
        room.paused = paused;
        this.save(room);
      }
    }
    if (!send(destination, raw)) {
      this.closeSocket(destination, 1000);
      this.detach(room, other);
      this.arm(now);
      return;
    }
    room.quiet[other] += bytes;
  }

  // ---------------------------------------------------------------- timers
  // One alarm per object: the earliest of room deadlines, first-message
  // timeouts, keepalives and idle checks. Never setTimeout: it blocks hibernation.
  arm(now) {
    let next = Infinity;
    const hello = this.seconds(HELLO_SECONDS), idle = this.seconds(IDLE_SECONDS);
    for (const m of this.meta.values()) if (m.phase === 'hello') next = Math.min(next, m.t0 + hello);
    for (const room of this.rooms.values()) {
      if (room.deadline) next = Math.min(next, room.deadline);
      if (room.pending || room.deadline) next = Math.min(next, room.keepAt);
      if (!room.pending) {
        for (const role of ROLES) if (room.sockets[role]) next = Math.min(next, room.seen[role] + idle);
      }
    }
    if (next === Infinity) {
      // The last room has closed and the object may now be evicted: save the day's
      // estimate (with the last <20 messages rounded up) or the soft limit drifts low.
      if (this.ticks) {
        this.ticks = 0;
        this.count(1, now);
      }
      this.flush();
      if (this.alarmAt !== null) {
        this.alarmAt = null;
        this.ctx.storage.deleteAlarm();
      }
      return;
    }
    next = Math.max(next, now + 1);
    if (this.alarmAt !== null && this.alarmAt <= next && this.alarmAt > now) return;
    this.alarmAt = next;
    this.ctx.storage.setAlarm(next);
  }

  async alarm() {
    const now = Date.now();
    this.alarmAt = null;
    try {
      this.count(1, now);
      this.flush();
      const hello = this.seconds(HELLO_SECONDS), idle = this.seconds(IDLE_SECONDS);
      for (const [ws, m] of [...this.meta]) {
        if (m.phase === 'hello' && now >= m.t0 + hello) this.refuse(ws, T.timeout, false);
      }
      for (const room of [...this.rooms.values()]) {
        if (room.closed) continue;
        if (room.deadline && now >= room.deadline) {
          this.end(room, room.pending ? T.expired : T.rejoinExpired);
          continue;
        }
        if (!room.pending) {
          for (const role of ROLES) {
            const ws = room.sockets[role];
            if (!ws || room.closed || now - room.seen[role] < idle) continue;
            this.depart(room, role, ws);
            this.closeSocket(ws, 1000);
          }
        }
        if (room.closed || now < room.keepAt) continue;
        room.keepAt = now + this.seconds(KEEPALIVE_SECONDS);
        if (room.pending) {
          if (open(room.sockets.host) && !event(room.sockets.host, { event: 'waiting', code: room.code })) {
            this.closeSocket(room.sockets.host, 1000);
            this.end(room, null);
          }
        } else if (room.deadline) {
          this.barrier(room, now);
        }
      }
    } catch (e) {
      console.error('relay: errore nell\'alarm', String((e && e.message) || e).slice(0, 200));
    }
    this.arm(Date.now());
  }
}
