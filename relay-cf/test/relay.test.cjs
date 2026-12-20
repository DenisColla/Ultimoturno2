/* node test/relay.test.cjs: black-box port of relay/test_relay.py against the
 * Cloudflare relay running on workerd (wrangler dev), real sockets only.
 * Three local relays: real time, fast timeouts (TIME_SCALE) and a long
 * session clock. Each test speaks from its own address (X-Test-Peer). */
'use strict';
const assert = require('node:assert/strict');
const { ORIGIN, PROTOCOL, sleep, startRelay, stopAll, connect, newPeer, rawGet } = require('./lib.cjs');

const FAST = 0.01, LONG = 0.05;
let normal, fast, long;
const results = [];

async function settle(relay) {
  // Like the Python tearDown: no room and no peer may survive a test.
  const end = Date.now() + 4000;
  let s;
  for (;;) {
    s = await relay.stats();
    if (!s.rooms.length && !s.peers) return;
    if (Date.now() > end) throw Error('stato residuo: ' + JSON.stringify({ rooms: s.rooms, peers: s.peers }));
    await sleep(50);
  }
}

async function host(relay, peer) {
  const ws = await connect(relay, { origin: ORIGIN, peer });
  ws.send('{"action":"create","version":1}');
  const msg = await ws.event(3000, ['waiting-repeat']);
  assert.equal(msg.event, 'waiting');
  assert.match(msg.code, /^[0-9]{8}$/);
  return [ws, msg.code];
}

async function join(relay, code, peer) {
  const ws = await connect(relay, { peer });
  ws.send(JSON.stringify({ action: 'join', version: 1, code }));
  return ws;
}

async function connected(relay, peer) {
  const [h, code] = await host(relay, peer);
  const g = await join(relay, code, peer);
  assert.deepEqual(await h.event(3000, ['waiting']), { event: 'connected', role: 'host' });
  assert.deepEqual(await g.json(), { event: 'connected', role: 'guest' });
  return [h, g, code];
}

// Resume v2: both phones must speak PROTOCOL for tickets to exist.
async function modern(relay, peer) {
  const [h, g, code] = await connected(relay, peer);
  h.send(JSON.stringify(['hello', 1, [PROTOCOL, 'salo', [1, 7, 'levels']]]));
  assert.equal((await g.next()).slice(0, 9), '["hello",');
  g.send(JSON.stringify(['hello', 1, [PROTOCOL, 'edo', null]]));
  const tickets = {};
  for (const [role, ws] of [['host', h], ['guest', g]]) {
    const msg = await ws.json();
    assert.equal(msg.event, 'ticket');
    assert.match(msg.ticket, /^[0-9a-f]{64}$/);
    tickets[role] = msg.ticket;
  }
  assert.equal((await h.next()).slice(0, 9), '["hello",');
  assert.notEqual(tickets.host, tickets.guest);
  return [h, g, code, tickets];
}

async function resume(relay, code, role, ticket, peer) {
  const ws = await connect(relay, { origin: ORIGIN, peer });
  ws.send(JSON.stringify({ action: 'resume', version: 2, code, role, ticket }));
  return ws;
}

async function leave(ws, ...others) {
  ws.send('{"action":"leave"}');
  for (const p of [ws, ...others]) await p.waitClosed();
}

async function syncBoth(h, g, skip = []) {
  const a = await h.event(3000, skip), b = await g.event(3000, skip);
  assert.equal(a.event, 'sync');
  assert.deepEqual({ event: b.event, id: b.id }, { event: 'sync', id: a.id });
  for (const ws of [h, g]) ws.send(JSON.stringify({ action: 'sync', id: a.id }));
  for (const ws of [h, g]) assert.deepEqual(await ws.event(3000, ['sync']), { event: 'resumed' });
  return a;
}

async function roomOf(relay, code) {
  return (await relay.stats()).rooms.find(r => r.code === code);
}

const tests = {
  async health_and_origin() {
    const reply = await rawGet(normal.port, '/healthz');
    assert.ok(reply.startsWith('HTTP/1.1 200 ') && reply.endsWith('ok\n'), reply);
    for (const [path, origin, status] of [['/room', 'https://example.org', 403], ['/room?code=1', ORIGIN, 404],
      ['/', null, 404], ['/healthz/x', null, 404]]) {
      await assert.rejects(connect(normal, { path, origin }), e => e.status === status);
    }
    assert.match(await rawGet(normal.port, '/room'), /^HTTP\/1\.1 426 /);
    assert.match(await rawGet(normal.port, '/room?x'), /^HTTP\/1\.1 404 /);
  },

  async transparent_text_and_close() {
    const peer = newPeer();
    const [h, g, code] = await connected(normal, peer);
    assert.match(code, /^[0-9]{8}$/);
    const third = await join(normal, code, peer);
    assert.equal((await third.json()).event, 'error');
    await third.waitClosed();
    for (const [sender, receiver] of [[h, g], [g, h]]) {
      const frames = ['["ping",1,null]', ' ["prova", "Città 👋"] ', 'è'.repeat(65536)];
      for (const f of frames) sender.send(f);
      for (const f of frames) assert.equal(await receiver.next(), f);
    }
    g.close();
    await h.waitClosed();
  },

  async race_and_disconnect() {
    const peer = newPeer();
    const [h, code] = await host(normal, peer);
    const [a, b] = await Promise.all([join(normal, code, peer), join(normal, code, peer)]);
    const answers = await Promise.all([a.json(), b.json()]);
    assert.deepEqual(answers.map(m => m.event).sort(), ['connected', 'error']);
    h.close();
    await Promise.all([a.waitClosed(), b.waitClosed()]);
    const late = await join(normal, code, peer);
    assert.equal((await late.json()).event, 'error');
    await late.waitClosed();
  },

  async invalid_and_rate_limited() {
    for (const text of ['{', Buffer.from('{}'), '{"action":"create","version":true}',
      '{"action":"join","version":1,"code":12345678}', '{"action":"join","version":1,"code":"ab345678"}',
      '{"action":"create","version":1,"x":0}', '[]']) {
      const ws = await connect(normal);
      ws.send(text);
      const msg = await ws.json();
      assert.equal(msg.event, 'error');
      assert.ok(msg.message);
      assert.equal(await ws.waitClosed(), 1008);
    }
  },

  // Python: X-Forwarded-For only behind TRUSTED_PROXY. Cloudflare: the
  // address comes from the edge, forged forwarding headers are ignored and
  // the 21st attempt of one address within a minute is refused (retry:true).
  async upstream_ip_is_edge_only() {
    const peer = newPeer();
    const sockets = [];
    for (let i = 0; i < 20; i++) {
      const ws = await connect(normal, { peer, headers: { 'X-Forwarded-For': '192.0.2.' + (i + 1) + ', 198.51.100.7', 'X-UT-Peer': '203.0.113.' + i } });
      ws.send('[]');
      assert.match((await ws.json()).message, /non valida/);
      sockets.push(ws);
    }
    const limited = await connect(normal, { peer, headers: { 'X-Forwarded-For': '192.0.2.99' } });
    const msg = await limited.json();
    assert.match(msg.message, /Troppi tentativi/);
    assert.equal(msg.retry, true);
    assert.equal(await limited.waitClosed(), 1008);
    const ips = (await normal.stats()).ips;
    assert.ok(ips.includes(peer));
    assert.ok(!ips.some(ip => ip.startsWith('192.0.2.') || ip.startsWith('203.0.113.') || ip.startsWith('198.51.100.')), ips.join());
    // Without a test address the loopback address counts, never X-Forwarded-For.
    const plainWs = await connect(normal, { peer: null, headers: { 'X-Forwarded-For': '192.0.2.200' } });
    plainWs.send('[]');
    await plainWs.json();
    const seen = (await normal.stats()).ips;
    assert.ok(seen.includes('127.0.0.1') && !seen.includes('192.0.2.200'), seen.join());
    // IPv6 addresses count by their /64.
    const v6 = [];
    for (let i = 0; i < 2; i++) {
      const ws = await connect(normal, { peer: '2001:db8:aa:bb::' + (i + 1) });
      ws.send('[]');
      await ws.json();
      v6.push(ws);
    }
    assert.ok((await normal.stats()).ips.includes('2001:db8:aa:bb::/64'));
  },

  // Temporary refusals carry retry:true so a resuming phone may try again.
  async retry_hint_for_transient_refusals() {
    const peer = newPeer();
    const held = [];
    for (let i = 0; i < 16; i++) held.push(await connect(normal, { peer }));
    const busy = await connect(normal, { peer });
    const b = await busy.json();
    assert.match(b.message, /occupato/);
    assert.equal(b.retry, true);
    for (const ws of held) ws.close();
    await Promise.all(held.map(ws => ws.waitClosed()));
    for (let i = 0; i < 3; i++) {
      const ws = await connect(normal, { peer });
      ws.close();
      await ws.waitClosed();
    }
    const limited = await connect(normal, { peer });
    const msg = await limited.json();
    assert.match(msg.message, /Troppi tentativi/);
    assert.equal(msg.retry, true);
    // A refusal that a retry cannot fix has no hint.
    const other = newPeer();
    const ws = await connect(normal, { peer: other });
    ws.send(JSON.stringify({ action: 'resume', version: 2, code: '12345678', role: 'guest', ticket: 'a'.repeat(64) }));
    const missing = await ws.json();
    assert.match(missing.message, /inesistente/);
    assert.ok(!('retry' in missing));
  },

  async timeout_and_waiting_protocol() {
    const ws = await connect(fast);
    assert.match((await ws.json()).message, /scaduta/);
    let [h] = await host(fast);
    assert.match((await h.event(8000, ['waiting'])).message, /scaduta/);
    await h.waitClosed();
    [h] = await host(normal);
    h.send('prematuro');
    assert.equal((await h.json()).event, 'error');
    await h.waitClosed();
    // Idle: 150 s scaled. Both sockets close, the room ends without tickets.
    const [a, b] = await connected(fast);
    await Promise.all([a.waitClosed(4000), b.waitClosed(4000)]);
  },

  async caps_and_invalid_game_frames() {
    for (const [payload, expected] of [[Buffer.from('binary'), 1003], ['a'.repeat(131073), 1009], ['', 1003]]) {
      const [h, g] = await connected(normal);
      h.send(payload);
      await assert.rejects(g.next(3000), e => e.closed !== undefined);
      assert.equal(await h.waitClosed(), expected);
    }
    // MAX_PER_IP 16, then MAX_PEERS 128 sockets in any phase.
    const one = newPeer();
    const held = [];
    for (let i = 0; i < 16; i++) held.push(await connect(normal, { peer: one }));
    const over = await connect(normal, { peer: one });
    assert.match((await over.json()).message, /occupato/);
    for (let i = 0; i < 7; i++) {
      const p = newPeer();
      for (let j = 0; j < 16; j++) held.push(await connect(normal, { peer: p }));
    }
    assert.equal((await normal.stats()).peers, 128);
    const full = await connect(normal);
    const msg = await full.json();
    assert.match(msg.message, /occupato/);
    assert.equal(msg.retry, true);
    for (const ws of held) ws.close();
    await Promise.all(held.map(ws => ws.waitClosed()));
  },

  async resume_restores_the_seat() {
    const peer = newPeer();
    let [h, g, code, tickets] = await modern(normal, peer);
    g.drop();
    const waiting = await h.json();
    assert.equal(waiting.event, 'reconnecting');
    assert.ok(waiting.ms > 0 && waiting.ms <= 90000);
    // Game traffic during the barrier is discarded, never queued.
    h.send('["frame",9,{"lost":true},1]');
    g = await resume(normal, code, 'guest', tickets.guest, peer);
    await syncBoth(h, g);
    assert.equal((await roomOf(normal, code)).deadline, 0);
    for (const [s, r] of [[h, g], [g, h]]) {
      s.send('["ping",20,0,1]');
      assert.equal(await r.next(), '["ping",20,0,1]');
    }
    // The host's seat can be resumed too, and a half-open socket is replaced.
    const stale = h;
    h = await resume(normal, code, 'host', tickets.host, peer);
    await stale.waitClosed();
    await syncBoth(h, g);
    await leave(h, g);
  },

  async resume_rejects_wrong_ticket() {
    const peer = newPeer();
    let [h, g, code, tickets] = await modern(normal, peer);
    g.drop();
    assert.equal((await h.json()).event, 'reconnecting');
    for (const [role, ticket] of [['guest', tickets.host], ['guest', '0'.repeat(64)], ['host', tickets.guest]]) {
      const ws = await resume(normal, code, role, ticket, peer);
      const msg = await ws.json();
      assert.equal(msg.event, 'error');
      assert.match(msg.message, /Rientro non disponibile/);
      assert.ok(!('retry' in msg));
    }
    for (const text of [`{"action":"resume","version":2,"code":"${code}","role":"guest","ticket":"${tickets.guest}","x":1}`,
      `{"action":"resume","version":1,"code":"${code}","role":"guest","ticket":"${tickets.guest}"}`,
      `{"action":"resume","version":2,"code":"${code}","role":"guest","ticket":"${tickets.guest.toUpperCase()}"}`]) {
      const ws = await connect(normal, { peer });
      ws.send(text);
      assert.equal((await ws.json()).event, 'error');
    }
    const ws = await resume(normal, code !== '99999999' ? '99999999' : '99999998', 'guest', tickets.guest, peer);
    assert.match((await ws.json()).message, /inesistente/);
    // The room survives failed attempts and the real ticket still works.
    g = await resume(normal, code, 'guest', tickets.guest, peer);
    const sync = await g.json();
    assert.deepEqual(sync, await h.json());
    await leave(g, h);
  },

  async rejoin_window_expires() {
    const peer = newPeer();
    let [h, g, code, tickets] = await modern(fast, peer);
    g.drop();
    assert.equal((await h.json()).event, 'reconnecting');
    const msg = await h.event(4000, ['reconnecting']);
    assert.match(msg.message, /Tempo di rientro scaduto/);
    await h.waitClosed();
    const ws = await resume(fast, code, 'guest', tickets.guest, peer);
    assert.match((await ws.json()).message, /inesistente/);
    // Both phones lost: the reservation expires with nobody to tell.
    [h, g, code, tickets] = await modern(fast, peer);
    g.drop();
    assert.equal((await h.json()).event, 'reconnecting');
    h.drop();
    await sleep(90000 * FAST + 600);
    assert.equal(await roomOf(fast, code), undefined);
  },

  async sync_barrier() {
    const peer = newPeer();
    let [h, g, code, tickets] = await modern(normal, peer);
    g.drop();
    assert.equal((await h.json()).event, 'reconnecting');
    const deadline = (await roomOf(normal, code)).deadline;
    g = await resume(normal, code, 'guest', tickets.guest, peer);
    const first = (await h.json()).id;
    assert.equal((await g.json()).id, first);
    // A second drop during the barrier cannot extend the reservation.
    g.drop();
    assert.equal((await h.json()).event, 'reconnecting');
    g = await resume(normal, code, 'guest', tickets.guest, peer);
    const sync = await h.json();
    assert.deepEqual(await g.json(), sync);
    assert.ok(sync.id > first);
    assert.equal((await roomOf(normal, code)).deadline, deadline);
    // Stale or one-sided answers do not lift the barrier.
    h.send(JSON.stringify({ action: 'sync', id: first }));
    g.send(JSON.stringify({ action: 'sync', id: sync.id }));
    g.send('["input",5,[0],1]');
    await h.silent(300);
    assert.ok((await roomOf(normal, code)).deadline);
    h.send(JSON.stringify({ action: 'sync', id: sync.id }));
    for (const ws of [h, g]) assert.deepEqual(await ws.json(), { event: 'resumed' });
    // A late duplicate answer after the barrier is ignored, not fatal.
    h.send(JSON.stringify({ action: 'sync', id: sync.id }));
    h.send('["frame",30,{},1]');
    assert.equal(await g.next(), '["frame",30,{},1]');
    // Unknown control objects still end the room.
    g.send('{"action":"other"}');
    assert.match((await h.json()).message, /non valido/);
    await Promise.all([h.waitClosed(), g.waitClosed()]);
  },

  async paused_room_keeps_the_seat_longer() {
    const peer = newPeer();
    let [h, g, code, tickets] = await modern(normal, peer);
    // Only the host's reliable pause control counts, not the guest's request.
    g.send('["pause",2,true,1,1]');
    assert.equal(await h.next(), '["pause",2,true,1,1]');
    assert.equal((await roomOf(normal, code)).paused, false);
    h.send('["pause",3,true,1,1]');
    assert.equal(await g.next(), '["pause",3,true,1,1]');
    assert.equal((await roomOf(normal, code)).paused, true);
    g.drop();
    let waiting = await h.json();
    assert.equal(waiting.event, 'reconnecting');
    assert.ok(waiting.ms > 90000 && waiting.ms <= 600000, String(waiting.ms));
    g = await resume(normal, code, 'guest', tickets.guest, peer);
    await syncBoth(h, g);
    // Once the game resumes, a drop gets the usual window again.
    h.send('["pause",4,false,1,2]');
    assert.equal(await g.next(), '["pause",4,false,1,2]');
    g.drop();
    waiting = await h.json();
    assert.ok(waiting.ms <= 90000);
    await leave(h);
  },

  // Python drops samples when the socket's write buffer exceeds 32 KiB.
  // Workers exposes no buffer: a seat that stays silent for 256 KiB of
  // traffic loses frames and inputs, never controls, pings or its seat.
  async slow_reader_loses_samples_not_the_room() {
    const peer = newPeer();
    const [h, g, code] = await modern(normal, peer);
    const frame = JSON.stringify(['frame', 0, { a: 'x'.repeat(4000) }, 1]);
    for (let i = 0; i < 120; i++) h.send(frame);
    h.send('["ready",130,null,1,1]');
    h.send('["ping",131,0,1]');
    await h.silent(800);
    assert.equal((await roomOf(normal, code)).deadline, 0);
    let frames = 0;
    for (;;) {
      const text = await g.next(4000);
      if (text.startsWith('["frame",')) { frames++; continue; }
      assert.equal(text, '["ready",130,null,1,1]');
      break;
    }
    assert.equal(await g.next(), '["ping",131,0,1]');
    assert.ok(frames < 120 && frames >= 60, String(frames));
    // As soon as the guest speaks again it receives samples again.
    g.send('["ping",3,0,1]');
    assert.equal(await h.next(), '["ping",3,0,1]');
    h.send(frame);
    assert.equal(await g.next(), frame);
    await leave(h, g);
  },

  // Ten simulated minutes at 20 Hz each way, a 250-message catch-up burst
  // and a resume halfway. TIME_SCALE replaces Python's fake clock.
  async long_session_with_bursts() {
    const peer = newPeer();
    let [h, g, code, tickets] = await modern(long, peer);
    let sent = 0, received = 0;
    const frame = JSON.stringify(['frame', 0, { a: new Array(300).fill(100) }, 1]);
    const input = '["input",1,[0,0,0,0,0,0,0,0,0,0,1,4,0,0,0,0],1]';
    async function pump(count, step) {
      for (let i = 0; i < count; i++) {
        h.send(frame);
        g.send(input);
        sent++;
      }
      for (let i = 0; i < count; i++) {
        assert.equal(await g.next(), frame);
        assert.ok((await h.next()).startsWith('["input"'));
        received++;
      }
      if (step) await sleep(count * step * 1000 * LONG);
    }
    for (let minute = 0; minute < 10; minute++) {
      for (let i = 0; i < 12; i++) await pump(100, 0.05);
      if (minute === 4) {
        // A stalled network releases a backlog that a burst of 128 would refuse.
        await sleep(12 * 1000 * LONG);
        await pump(250, 0);
        await sleep(5 * 1000 * LONG);
      }
      if (minute === 6) {
        g.drop();
        assert.equal((await h.json()).event, 'reconnecting');
        g = await resume(long, code, 'guest', tickets.guest, peer);
        await syncBoth(h, g, ['reconnecting']);
      }
    }
    assert.equal(sent, received);
    assert.equal(sent, 12250);
    assert.ok(await roomOf(long, code));
    await leave(h, g);
  },
};

(async () => {
  const t0 = Date.now();
  [normal, fast, long] = await Promise.all([startRelay(), startRelay({ scale: FAST }), startRelay({ scale: LONG })]);
  console.log('wrangler dev pronto: normale :' + normal.port + ', veloce :' + fast.port + ' (x' + FAST + '), lunga :' + long.port + ' (x' + LONG + ') in ' + (Date.now() - t0) + ' ms');
  const only = process.argv.slice(2);
  let failed = 0;
  for (const [name, fn] of Object.entries(tests)) {
    if (only.length && !only.includes(name)) continue;
    const start = Date.now();
    try {
      await fn();
      for (const r of [normal, fast, long]) await settle(r);
      console.log('OK   ' + name + ' (' + (Date.now() - start) + ' ms)');
      results.push([name, true]);
    } catch (e) {
      failed++;
      console.log('FAIL ' + name + ': ' + (e && e.stack || e));
      results.push([name, false]);
      // Leave a clean slate for the next test.
      await sleep(500);
    }
  }
  await stopAll();
  console.log((failed ? 'FALLITI ' + failed : 'Tutti i ' + results.length + ' test superati') + ' · relay.test.cjs');
  process.exit(failed ? 1 : 0);
})().catch(async e => {
  console.error(e);
  await stopAll();
  process.exit(1);
});
