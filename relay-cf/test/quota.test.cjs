/* node test/quota.test.cjs: free daily quota on Cloudflare.
 *  - TEST_FORCE_QUOTA: the Worker refuses every upgrade with the quota frame;
 *  - SOFT_DAILY_LIMIT: past the threshold new rooms and joins are refused,
 *    a valid resume of a running game still passes;
 *  - quotaText: 1:00 in winter, 2:00 with Italian daylight saving time, both
 *    in Node and inside workerd (ICU time zones). */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { ORIGIN, PROTOCOL, startRelay, stopAll, connect, newPeer } = require('./lib.cjs');

const WINTER = Date.UTC(2027, 0, 15, 12), SUMMER = Date.UTC(2027, 6, 15, 12);
const EXACT = "Server gratuito: limite giornaliero raggiunto, riprova dopo l'1:00";

(async () => {
  const { quotaText, nextReset, isQuotaFailure } = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'quota.js')).href);
  // Which Durable Object failures the Worker reports as the daily quota (quota:true, no
  // retry) and which as «Server occupato» (retry:true): a DO reset during a resume
  // must be retried, not end the game with «limite giornaliero raggiunto».
  for (const m of ['Exceeded allowed volume of requests in Durable Objects free tier.',
    'Exceeded allowed rows written in Durable Objects free tier.',
    'KV put() limit exceeded for the day.', 'Daily request limit reached', 'Your account quota is exhausted']) {
    assert.equal(isQuotaFailure(m), true, 'quota: ' + m);
  }
  for (const m of ['Durable Object storage operation exceeded timeout which caused object to be reset.',
    'Durable Object exceeded its memory limit and was reset.', 'Exceeded CPU time limit.',
    'Durable Object is overloaded. Too many requests queued.', 'Network connection lost.',
    'Durable Object reset because its code was updated.', '500', '', null]) {
    assert.equal(isQuotaFailure(m), false, 'transitorio: ' + m);
  }
  console.log('OK   errori del Durable Object: piano gratuito → quota, reset/timeout/memoria/CPU → riprova');
  assert.equal(quotaText(WINTER), EXACT);
  assert.equal(quotaText(SUMMER), 'Server gratuito: limite giornaliero raggiunto, riprova dopo le 2:00');
  assert.equal(nextReset(WINTER), Date.UTC(2027, 0, 16));
  assert.equal(nextReset(Date.UTC(2027, 0, 16)), Date.UTC(2027, 0, 17));
  // Around the 2027 switches (28 March and 31 October, 01:00 UTC): the reset
  // at 00:00 UTC of 28 March is still winter time, that of 31 October summer.
  assert.equal(quotaText(Date.UTC(2027, 2, 27, 10)), EXACT);
  assert.match(quotaText(Date.UTC(2027, 2, 28, 10)), /le 2:00$/);
  assert.match(quotaText(Date.UTC(2027, 9, 30, 10)), /le 2:00$/);
  assert.equal(quotaText(Date.UTC(2027, 9, 31, 10)), EXACT);
  assert.ok(EXACT.length <= 160);
  console.log('OK   quotaText in Node: inverno l\'1:00, estate le 2:00, cambi d\'ora');

  const [forced, soft] = await Promise.all([startRelay({ force: true }), startRelay({ soft: 3 })]);
  try {
    // Same text computed inside workerd.
    for (const [t, expected] of [[WINTER, quotaText(WINTER)], [SUMMER, quotaText(SUMMER)]]) {
      const res = await fetch(forced.http + '/__quota?t=' + t);
      assert.equal(await res.text(), expected);
    }
    console.log('OK   quotaText in workerd (Intl Europe/Rome)');

    const ws = await connect(forced, { origin: ORIGIN });
    const before = Date.now();
    const frame = await ws.json();
    assert.equal(frame.event, 'error');
    assert.equal(frame.quota, true);
    assert.equal(frame.message, quotaText(before));
    assert.ok(!('retry' in frame));
    assert.equal(frame.reset, nextReset(before));
    assert.equal(await ws.waitClosed(), 1008);
    console.log('OK   quota forzata: frame error con quota:true, reset ' + new Date(frame.reset).toISOString() + ', chiusura 1008');

    const peer = newPeer();
    const h = await connect(soft, { origin: ORIGIN, peer });           // 1
    h.send('{"action":"create","version":1}');
    const { code } = await h.json();
    let g = await connect(soft, { peer });                              // 2
    g.send(JSON.stringify({ action: 'join', version: 1, code }));
    assert.equal((await h.json()).event, 'connected');
    assert.equal((await g.json()).event, 'connected');
    h.send(JSON.stringify(['hello', 1, [PROTOCOL, 'salo', null]]));
    await g.next();
    g.send(JSON.stringify(['hello', 1, [PROTOCOL, 'edo', null]]));
    const tickets = { host: (await h.json()).ticket, guest: (await g.json()).ticket };
    assert.match(tickets.guest, /^[0-9a-f]{64}$/);
    await h.next();
    const second = await connect(soft, { origin: ORIGIN, peer });       // 3
    second.send('{"action":"create","version":1}');
    const waiting = await second.json();
    assert.equal(waiting.event, 'waiting');
    const third = await connect(soft, { origin: ORIGIN, peer });        // 4: over the threshold
    third.send('{"action":"create","version":1}');
    const refused = await third.json();
    assert.equal(refused.quota, true);
    assert.equal(refused.message, quotaText(Date.now()));
    assert.equal(await third.waitClosed(), 1008);
    const late = await connect(soft, { peer });                         // 5: joins are refused too
    late.send(JSON.stringify({ action: 'join', version: 1, code: waiting.code }));
    assert.equal((await late.json()).quota, true);
    // The running game continues: a dropped guest resumes its seat.
    g.drop();
    assert.equal((await h.json()).event, 'reconnecting');
    g = await connect(soft, { origin: ORIGIN, peer });                  // 6
    g.send(JSON.stringify({ action: 'resume', version: 2, code, role: 'guest', ticket: tickets.guest }));
    const sync = await g.json();
    assert.equal(sync.event, 'sync');
    assert.deepEqual(await h.json(), sync);
    for (const ws2 of [h, g]) ws2.send(JSON.stringify({ action: 'sync', id: sync.id }));
    for (const ws2 of [h, g]) assert.deepEqual(await ws2.json(), { event: 'resumed' });
    h.send('["ping",1,0,1]');
    assert.equal(await g.next(), '["ping",1,0,1]');
    assert.ok((await soft.stats()).used >= 6);
    h.send('{"action":"leave"}');
    second.close();
    await Promise.all([h.waitClosed(), g.waitClosed(), second.waitClosed()]);
    console.log('OK   soglia preventiva: 4ª richiesta di stanza e join rifiutati con quota:true, resume valido accettato');
  } finally {
    await stopAll();
  }
  console.log('Tutti i test superati · quota.test.cjs');
})().catch(async e => {
  console.error('FAIL', e);
  await stopAll();
  process.exit(1);
});
