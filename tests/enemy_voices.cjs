'use strict';
const assert = require('node:assert/strict');
global.window = globalThis;
require('../build_apk/assets/voice-space.js');
require('../build_apk/assets/roster.js');

const {locate, create} = UTVoiceSpace;
const listener = {x: 2, y: 3, z: -4};
const point = (z, x = 0, y = 0) => ({x: 2 + x, y: 4.62 + y, z: -4 + z});
const at = (z, giant = false) => locate({}, point(z), listener, 0, giant);
assert(at(0).distance < 1e-10);
assert.equal(locate({}, point(0, 0, 5), listener, 0, false).gain, at(5).gain);
assert(locate({}, point(0, 8), listener, 0, false).pan < 0);
assert(locate({}, point(0, 8), listener, Math.PI, false).pan > 0);
for (const giant of [false, true]) {
  let prev = at(0, giant);
  for (let d = 1; d <= 45; d++) {
    const now = at(d, giant);
    assert(now.gain >= 0 && now.gain <= prev.gain && now.hz <= prev.hz);
    assert(giant ? now.send >= prev.send : now.send === 0);
    prev = now;
  }
  assert(at(2, giant).hz > at(20, giant).hz);
}
assert(at(5).gain > at(20).gain && at(39).gain > 0 && at(40).gain === 0);
assert(at(40, true).gain > at(40).gain && at(40, true).gain > .3);
assert(at(40, true).send > at(2, true).send);

// Keep the last automation event and trace the actual audio graph, without a sound card.
const param = () => ({
  cancelScheduledValues() {},
  setValueAtTime(...args) { this.start = args; },
  setTargetAtTime(...args) { this.ramp = args; }
});
const node = fields => ({...fields, outputs: [],
  connect(to) { this.outputs.push(to); }, disconnect() { this.outputs.length = 0; }
});
const ctx = {
  sampleRate: 44100, currentTime: 3, destination: node({}),
  createGain: () => node({gain: param()}),
  createStereoPanner: () => node({pan: param()}),
  createBiquadFilter: () => node({frequency: param(), Q: param()}),
  createDynamicsCompressor: () => node({threshold: {}, knee: {}, ratio: {}, attack: {}, release: {}}),
  createConvolver: () => node({}),
  createBuffer(count, n, rate) {
    assert.equal(count, 2);
    assert.equal(rate, this.sampleRate);
    const data = [new Float32Array(n), new Float32Array(n)];
    return {getChannelData: i => data[i]};
  }
};
const room = create(ctx);
const regular = room.regular();
for (const channel of [regular, room.boss]) {
  const pan = channel.input.outputs[0], dry = pan.outputs[0].gain;
  channel.position(point(30), listener, 0, true);
  assert.deepEqual(dry.start, [channel.mix.gain, ctx.currentTime]);
  channel.position(point(2, -2), listener, 0, false);
  assert(dry.ramp[0] > dry.start[0] && dry.ramp[2] > 0);
  assert(channel.input.frequency.ramp[0] > channel.input.frequency.start[0]);
  assert(pan.pan.ramp[0] > 0);
  if (channel.send) assert(channel.send.gain.ramp[0] < channel.send.gain.start[0]);
  channel.fade();
  assert.equal(dry.ramp[0], 0);
}
assert.equal(regular.send, null);
const send = room.boss.send;
assert.equal(send.gain.ramp[0], 0);
room.openRoom();
room.openRoom();
assert.equal(send.outputs.length, 1);
const reverb = send.outputs[0], ir = reverb.buffer;
const energy = (x, start, end) => x.subarray(start, end).reduce((sum, y) => sum + y*y, 0);
for (const side of [0, 1]) {
  const samples = ir.getChannelData(side), fs = ctx.sampleRate;
  assert(samples.length > 2 * fs);
  assert.equal(energy(samples, 0, .03 * fs), 0);
  const tail = energy(samples, fs, 2 * fs);
  assert(tail > 0 && energy(samples, 0, fs) > 10 * tail);
}
assert(ir.getChannelData(0).some((v, i) => v !== ir.getChannelData(1)[i]));
room.closeRoom();
assert.equal(send.outputs.length + reverb.outputs.length, 0);
room.openRoom();
assert.equal(send.outputs[0].buffer, ir);
for (const boss of UTRoster.levelBosses) {
  const level = boss.levelGlobalIndex;
  if (level > 9 || level % 3) assert(!boss.worldVoice);
  else {
    assert.equal(boss.worldVoice, `audio-boss/world_${level / 3}.wav`);
    assert(UTRoster.speechSeconds[boss.worldVoice] > 0);
  }
}
console.log('OK · distanza, altezza, filtro, stereo, dissolvenze, riverbero e boss di fine mondo');
