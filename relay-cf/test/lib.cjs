/* Helpers for the relay-cf tests: start wrangler dev through test/dev.cjs and
 * drive real WebSocket clients (package `ws`, pinned in package.json). */
'use strict';
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const WebSocket = require('ws');

const ORIGIN = 'https://appassets.androidplatform.net';
const PROTOCOL = 'UT/2.0/5';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const relays = new Set();

function startRelay(options = {}) {
  const env = { ...process.env, PORT: '0', HOST: '127.0.0.1', RELAY_TEST_HOOKS: options.hooks === false ? '' : '1' };
  delete env.RELAY_TIME_SCALE; delete env.RELAY_SOFT_LIMIT; delete env.RELAY_FORCE_QUOTA;
  if (options.scale) env.RELAY_TIME_SCALE = String(options.scale);
  if (options.soft) env.RELAY_SOFT_LIMIT = String(options.soft);
  if (options.force) env.RELAY_FORCE_QUOTA = '1';
  if (options.copy) env.RELAY_COPY = '1'; else delete env.RELAY_COPY;
  const child = spawn(process.execPath, [path.join(__dirname, 'dev.cjs')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '', err = '';
  child.stderr.on('data', d => { err = (err + d).slice(-3000); });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('wrangler dev non pronto: ' + err)), 90000);
    child.on('exit', code => { clearTimeout(timer); reject(Error('dev.cjs uscito (' + code + '): ' + err)); });
    child.stdout.on('data', d => {
      out += d;
      const m = out.match(/Relay pronto sulla porta (\d+)\r?\n/);
      if (!m) return;
      clearTimeout(timer);
      const copy = out.match(/Copia in (.+)\r?\n/);
      const relay = {
        port: Number(m[1]),
        dir: copy ? copy[1] : null,
        url: 'ws://127.0.0.1:' + m[1],
        http: 'http://127.0.0.1:' + m[1],
        stop() {
          relays.delete(relay);
          if (child.exitCode !== null) return Promise.resolve();
          return new Promise(r => { child.once('exit', r); child.kill('SIGTERM'); setTimeout(r, 5000).unref(); });
        },
        async stats() {
          const res = await fetch(relay.http + '/__stats');
          return res.json();
        },
      };
      child.removeAllListeners('exit');
      relays.add(relay);
      resolve(relay);
    });
  });
}

async function stopAll() {
  await Promise.all([...relays].map(r => r.stop()));
}

let peerSeq = 0;
// Every test speaks from its own address (X-Test-Peer, honoured only with
// TEST_HOOKS) so the 20 attempts per minute budget does not leak across tests.
function newPeer() {
  peerSeq++;
  return '10.' + ((peerSeq >> 8) & 255) + '.' + (peerSeq & 255) + '.1';
}

class Client {
  constructor(ws) {
    this.ws = ws;
    this.queue = [];
    this.waiters = [];
    this.closeCode = null;
    this.closed = new Promise(resolve => { this.resolveClosed = resolve; });
    ws.on('message', (data, binary) => {
      const text = binary ? data : String(data);
      const w = this.waiters.shift();
      if (w) w.resolve(text); else this.queue.push(text);
    });
    ws.on('close', code => {
      this.closeCode = code;
      for (const w of this.waiters.splice(0)) w.reject(Object.assign(Error('closed ' + code), { closed: code }));
      this.resolveClosed(code);
    });
    ws.on('error', () => {});
  }

  send(data) { this.ws.send(data); }

  next(timeout = 3000) {
    if (this.queue.length) return Promise.resolve(this.queue.shift());
    if (this.closeCode !== null) return Promise.reject(Object.assign(Error('closed ' + this.closeCode), { closed: this.closeCode }));
    return new Promise((resolve, reject) => {
      const w = { resolve: v => { clearTimeout(t); resolve(v); }, reject: e => { clearTimeout(t); reject(e); } };
      const t = setTimeout(() => {
        const i = this.waiters.indexOf(w);
        if (i >= 0) this.waiters.splice(i, 1);
        reject(Object.assign(Error('timeout'), { timeout: true }));
      }, timeout);
      this.waiters.push(w);
    });
  }

  async json(timeout) { return JSON.parse(await this.next(timeout)); }

  // Next relay event, skipping repeated keepalives the caller does not want.
  async event(timeout = 3000, skip = []) {
    const end = Date.now() + timeout;
    for (;;) {
      const msg = await this.json(Math.max(1, end - Date.now()));
      if (!skip.includes(msg.event)) return msg;
    }
  }

  async silent(ms) {
    try {
      const m = await this.next(ms);
      throw Error('messaggio inatteso: ' + String(m).slice(0, 80));
    } catch (e) {
      if (!e.timeout) throw e;
    }
  }

  async waitClosed(timeout = 3000) {
    let t;
    const r = await Promise.race([this.closed, new Promise(res => { t = setTimeout(() => res('timeout'), timeout); })]);
    clearTimeout(t);
    if (r === 'timeout') throw Error('il socket non si è chiuso');
    return r;
  }

  close(code) { try { this.ws.close(code); } catch (_) {} }
  // No close frame: the relay only sees the TCP connection vanish.
  drop() { this.ws.terminate(); }
}

function connect(relay, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (opts.origin) headers.Origin = opts.origin;
  if (opts.peer !== null) headers['X-Test-Peer'] = opts.peer || newPeer();
  const ws = new WebSocket(relay.url + (opts.path || '/room'), { headers, perMessageDeflate: false, handshakeTimeout: 5000 });
  return new Promise((resolve, reject) => {
    ws.once('open', () => resolve(new Client(ws)));
    ws.once('unexpected-response', (req, res) => {
      reject(Object.assign(Error('HTTP ' + res.statusCode), { status: res.statusCode }));
      req.destroy();
    });
    ws.once('error', reject);
  });
}

function rawGet(port, pathName) {
  return new Promise((resolve, reject) => {
    const s = net.connect(port, '127.0.0.1');
    let data = '';
    s.on('data', d => { data += d; });
    s.on('end', () => resolve(data));
    s.on('error', reject);
    s.write('GET ' + pathName + ' HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n');
  });
}

module.exports = { WebSocket, ORIGIN, PROTOCOL, sleep, startRelay, stopAll, connect, newPeer, rawGet, Client };
