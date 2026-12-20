/* node test/usage.test.cjs: the day's Durable Object request estimate survives eviction.
 * The Relay class runs in Node with a stub of DurableObject and of the SQLite storage
 * (no wrangler). A game ends below the 500-request flush threshold: when the last room
 * closes (no alarm left) the estimate, with the last <20 messages rounded up, is on
 * SQLite, so a fresh object (evicted and reloaded) starts from it (review 2.0). */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const src = path.join(__dirname, '..', 'src');
const STUB = 'class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }';

(async () => {
  let code = fs.readFileSync(path.join(src, 'index.js'), 'utf8');
  const head = "import { DurableObject } from 'cloudflare:workers';";
  assert.ok(code.includes(head));
  code = code.replace(head, STUB).replace("from './quota.js'", 'from ' + JSON.stringify(pathToFileURL(path.join(src, 'quota.js')).href));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ut-relay-'));
  const file = path.join(dir, 'relay.mjs');
  fs.writeFileSync(file, code);
  try {
    const { Relay } = await import(pathToFileURL(file).href);
    const usage = new Map(), alarms = [];
    const sql = {
      exec(q, ...a) {
        q = q.replace(/\s+/g, ' ').trim();
        if (q.startsWith('DELETE FROM usage WHERE day <>')) { for (const k of [...usage.keys()]) if (k !== a[0]) usage.delete(k); return []; }
        if (q.startsWith('DELETE FROM usage')) { usage.clear(); return []; }
        if (q.startsWith('SELECT count FROM usage')) return usage.has(a[0]) ? [{ count: usage.get(a[0]) }] : [];
        if (q.startsWith('INSERT OR REPLACE INTO usage')) { usage.set(a[0], a[1]); return []; }
        return [];
      },
    };
    const ctx = {
      storage: { sql, setAlarm(t) { alarms.push(t); }, deleteAlarm() { alarms.push(null); } },
      getWebSockets: () => [], blockConcurrencyWhile: f => f(), acceptWebSocket() {},
    };
    let relay = new Relay(ctx, {});
    assert.equal(relay.used, 0);
    // One game: 2 upgrades, then 1234 incoming messages on a seated socket.
    const now = Date.now();
    relay.count(2, now);
    const ws = { close() {}, send() {}, serializeAttachment() {}, readyState: 1 };
    relay.meta.set(ws, { sid: 1, addr: '10.0.0.1', t0: now, phase: 'room', role: 'host', code: '00012345' });
    relay.peers.set('10.0.0.1', 1); relay.total = 1;
    for (let i = 0; i < 1234; i++) relay.webSocketMessage(ws, '["frame",1,{},1]');
    assert.equal(relay.used, 2 + 61);
    assert.equal(usage.size, 0, 'salvato prima della soglia');
    // The socket goes: no room, no hello pending → no alarm, the object may be evicted.
    relay.lost(ws);
    assert.equal(relay.meta.size, 0);
    relay = new Relay(ctx, {});
    assert.equal(relay.used, 2 + 62, 'stima del giorno persa allo sfratto: ' + relay.used + ' invece di 64');
    // Nothing new to save: closing again writes nothing.
    usage.set(String(Math.floor(now / 86400000)), 64);
    relay.arm(Date.now());
    assert.equal(relay.used, 64);
    console.log('OK   stima delle richieste salvata alla chiusura dell\'ultima stanza: 64 dopo lo sfratto (prima 0)');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log('Tutti i test superati · usage.test.cjs');
})().catch(e => {
  console.error('FAIL', e);
  process.exit(1);
});
