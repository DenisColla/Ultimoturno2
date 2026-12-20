/* node test/keepalive.test.cjs: application keepalives that keep Cloudflare
 * from closing quiet WebSockets (Durable Objects cannot send protocol pings).
 *  - TIME_SCALE 0.02 (40 s → 0.8 s): a waiting host receives repeated
 *    "waiting" with the same code; a barrier repeats "reconnecting" to the
 *    survivor and "sync" (same id) to both phones until both answer.
 *  - real time: a live room stays silent for 12 s (the runtime may hibernate
 *    the object after ~10 s) and then carries traffic again, room intact;
 *  - restart: wrangler restarts the object (as a deploy may do). Rooms come
 *    back from SQLite, seats without a socket get the rejoin window and the
 *    phones resume with their tickets; an invitation without host ends. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ORIGIN, PROTOCOL, sleep, startRelay, stopAll, connect, newPeer } = require('./lib.cjs');

// 40 s → 0.8 s. The silent survivor of a barrier is still subject to the idle
// timeout (150 s → 3 s), exactly like the Python relay.
const SCALE = 0.02;

async function modern(relay, peer) {
  const h = await connect(relay, { origin: ORIGIN, peer });
  h.send('{"action":"create","version":1}');
  const { code } = await h.json();
  const g = await connect(relay, { peer });
  g.send(JSON.stringify({ action: 'join', version: 1, code }));
  assert.equal((await h.event(3000, ['waiting'])).event, 'connected');
  assert.equal((await g.json()).event, 'connected');
  h.send(JSON.stringify(['hello', 1, [PROTOCOL, 'salo', null]]));
  await g.next();
  g.send(JSON.stringify(['hello', 1, [PROTOCOL, 'edo', null]]));
  const tickets = { host: (await h.json()).ticket, guest: (await g.json()).ticket };
  await h.next();
  return { h, g, code, tickets };
}

(async () => {
  const [fast, real, copy] = await Promise.all([startRelay({ scale: SCALE }), startRelay(), startRelay({ copy: true })]);
  try {
    // 1. Waiting host: at least three identical "waiting", the socket stays open.
    const peer = newPeer();
    const h0 = await connect(fast, { origin: ORIGIN, peer });
    h0.send('{"action":"create","version":1}');
    const first = await h0.json();
    assert.equal(first.event, 'waiting');
    const t0 = Date.now();
    for (let i = 0; i < 3; i++) assert.deepEqual(await h0.json(2000), first);
    assert.ok(Date.now() - t0 >= 3 * 40000 * SCALE * 0.9, 'keepalive troppo frequente');
    assert.equal(h0.closeCode, null);
    // The partner still joins normally after the keepalives.
    const g0 = await connect(fast, { peer });
    g0.send(JSON.stringify({ action: 'join', version: 1, code: first.code }));
    assert.deepEqual(await h0.event(2000, ['waiting']), { event: 'connected', role: 'host' });
    assert.deepEqual(await g0.json(), { event: 'connected', role: 'guest' });
    h0.close(); g0.close();
    await Promise.all([h0.waitClosed(), g0.waitClosed()]);
    console.log('OK   attesa del compagno: "waiting" ripetuto ogni ' + 40000 * SCALE + ' ms con lo stesso codice, socket aperto');

    // 2. Barrier in a paused room (600 s scaled = 12 s): repeated reconnecting.
    let { h, g, code, tickets } = await modern(fast, peer);
    h.send('["pause",3,true,1,1]');
    await g.next();
    g.drop();
    const msgs = [];
    for (let i = 0; i < 2; i++) msgs.push(await h.json(2000));
    assert.ok(msgs.every(m => m.event === 'reconnecting'), JSON.stringify(msgs));
    for (let i = 1; i < msgs.length; i++) assert.ok(msgs[i].ms < msgs[i - 1].ms);
    // Resume without answering the sync: both phones get the same sync again.
    g = await connect(fast, { origin: ORIGIN, peer });
    g.send(JSON.stringify({ action: 'resume', version: 2, code, role: 'guest', ticket: tickets.guest }));
    const s1 = await g.json(), s2 = await g.json(2000);
    assert.equal(s1.event, 'sync');
    assert.equal(s2.id, s1.id);
    assert.ok(s2.ms < s1.ms);
    const hs = await h.event(2000, ['reconnecting']);
    assert.equal(hs.id, s1.id);
    for (const ws of [h, g]) ws.send(JSON.stringify({ action: 'sync', id: s1.id }));
    for (const ws of [h, g]) assert.deepEqual(await ws.event(2000, ['sync']), { event: 'resumed' });
    h.send('{"action":"leave"}');
    await Promise.all([h.waitClosed(), g.waitClosed()]);
    console.log('OK   barriera: "reconnecting" ripetuto con ms decrescenti, "sync" ripetuto con lo stesso id finché entrambi rispondono');

    // 3. A live room stays silent long enough for hibernation, then plays on.
    ({ h, g, code } = await modern(real, newPeer()));
    const before = (await real.stats()).boot;
    await sleep(12000);
    h.send('["ping",7,0,1]');
    assert.equal(await g.next(), '["ping",7,0,1]');
    g.send('["input",8,[0],1]');
    assert.equal(await h.next(), '["input",8,[0],1]');
    const after = await real.stats();
    assert.ok(after.rooms.some(r => r.code === code && r.host && r.guest && r.tickets));
    h.send('{"action":"leave"}');
    await Promise.all([h.waitClosed(), g.waitClosed()]);
    console.log('OK   12 s di silenzio e poi traffico: stanza intatta (' +
      (before === after.boot ? 'oggetto rimasto in memoria' : 'oggetto ibernato e ricaricato dallo storage') + ')');

    // 4. Restart of the Durable Object: state reloaded from SQLite.
    const p4 = newPeer();
    ({ h, g, code, tickets } = await modern(copy, p4));
    const w = await connect(copy, { origin: ORIGIN, peer: p4 });
    w.send('{"action":"create","version":1}');
    const pendingCode = (await w.json()).code;
    const boot = (await copy.stats()).boot;
    const file = path.join(copy.dir, 'src', 'index.js');
    fs.appendFileSync(file, '\n// restart ' + Date.now() + '\n');
    await Promise.all([h.waitClosed(15000), g.waitClosed(15000), w.waitClosed(15000)]);
    let st;
    for (let i = 0; i < 100; i++) {
      try { st = await copy.stats(); if (st.boot !== boot) break; } catch (_) {}
      await sleep(100);
    }
    assert.notEqual(st.boot, boot, 'oggetto non riavviato');
    const room = st.rooms.find(r => r.code === code);
    assert.ok(room && room.tickets && room.deadline > Date.now() && !room.host && !room.guest, JSON.stringify(st.rooms));
    assert.ok(!st.rooms.some(r => r.code === pendingCode));
    h = await connect(copy, { origin: ORIGIN, peer: p4 });
    h.send(JSON.stringify({ action: 'resume', version: 2, code, role: 'host', ticket: tickets.host }));
    assert.equal((await h.json()).event, 'reconnecting');
    g = await connect(copy, { origin: ORIGIN, peer: p4 });
    g.send(JSON.stringify({ action: 'resume', version: 2, code, role: 'guest', ticket: tickets.guest }));
    const sync = await g.json();
    assert.deepEqual(await h.json(), sync);
    for (const ws of [h, g]) ws.send(JSON.stringify({ action: 'sync', id: sync.id }));
    for (const ws of [h, g]) assert.deepEqual(await ws.json(), { event: 'resumed' });
    h.send('["frame",1,{},1]');
    assert.equal(await g.next(), '["frame",1,{},1]');
    h.send('{"action":"leave"}');
    await Promise.all([h.waitClosed(), g.waitClosed()]);
    console.log('OK   riavvio dell\'oggetto: stanze ricaricate da SQLite, rientro con i ticket, invito senza host chiuso');
  } finally {
    await stopAll();
  }
  console.log('Tutti i test superati · keepalive.test.cjs');
})().catch(async e => {
  console.error('FAIL', e);
  await stopAll();
  process.exit(1);
});
