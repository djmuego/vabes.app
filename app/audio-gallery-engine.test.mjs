import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('./audio-gallery-engine.js', import.meta.url), 'utf8');
const ROLES = ['event', 'attention', 'alert', 'success', 'flight'];
const IDS = {event: 'bird-fixture-01', alert: 'bird-fixture-02', flight: 'bird-fixture-03'};
const flush = () => new Promise(resolve => setImmediate(resolve));

function harness({enabled = true, volume = .5, gesture = true} = {}) {
  const state = {enabled, volume, gesture, nativeConnected: false, now: 0};
  const requests = [], contexts = [], sources = [], gates = new Map(), timers = [];
  const data = {summary: {working: 0}, decisions: [], attention: []};
  class Gain {
    constructor() { this.gain = {value: 1, setTargetAtTime(value) { this.value = value; }}; }
    connect(node) { this.connected = node; }
    disconnect() {}
  }
  class BufferSource {
    constructor() { this.loop = false; sources.push(this); }
    connect(node) { this.connected = node; }
    disconnect() {}
    start() { this.started = true; }
    stop() { this.stopped = true; queueMicrotask(() => this.onended?.()); }
    finish() { this.onended?.(); }
  }
  class AudioContext {
    constructor() { this.state = 'running'; this.destination = {}; contexts.push(this); }
    get currentTime() { return state.now / 1000; }
    createGain() { return new Gain(); }
    createBufferSource() { return new BufferSource(); }
    async decodeAudioData() { return {duration: .5}; }
    async resume() { this.state = 'running'; }
    async close() { this.state = 'closed'; }
  }
  const baseSounds = {
    get status() { return {enabled: state.enabled, volume: state.volume, playing: null, flightPlaying: false}; },
    async unlock() { return true; },
    async play() { throw new Error('Private or legacy fallback must not bypass the adapter'); },
    async setFlightPlaying() { throw new Error('Private flight fallback must not bypass the adapter'); },
    setEnabled(value) { state.enabled = value; },
    setVolume(value) { state.volume = value; return value; },
    setAssignments() { return true; },
    dispose() {}
  };
  const context = vm.createContext({
    console, AudioContext, performance: {now: () => state.now},
    navigator: {userActivation: {get isActive() { return state.gesture; }}},
    document: {hidden: false, addEventListener() {}}, addEventListener() {},
    localStorage: {getItem: () => null, setItem() {}},
    VabesBirdCatalog: {entries: Object.values(IDS).map(id => ({id, url: '/audio-gallery/' + id + '.wav'}))},
    VabesSounds: baseSounds,
    VabesDashboard: {get status() { return {nativeConnected: state.nativeConnected, presentation: {owner: 'home'}}; }},
    D: data, AbortController, setTimeout, clearTimeout, clearInterval() {},
    setInterval(callback) { timers.push(callback); return timers.length; },
    async fetch(url) {
      assert.match(url, /^\/audio-gallery\/bird-fixture-0[123]\.wav$/);
      requests.push(url);
      if (gates.has(url)) await gates.get(url).promise;
      return {ok: true, async arrayBuffer() { return new ArrayBuffer(16); }};
    }
  });
  vm.runInContext(source, context, {filename: 'audio-gallery-engine.js'});
  const api = context.VabesSounds;
  function profile(changes = {}) {
    const value = context.VabesAudioEngine.profile;
    value.soundAssignments.event = IDS.event;
    value.soundAssignments.alert = IDS.alert;
    value.soundAssignments.flight = IDS.flight;
    for (const [key, patch] of Object.entries(changes)) value[key] = {...value[key], ...patch};
    assert.equal(api.setProfile(value), true);
    return value;
  }
  function hold(id) {
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    gates.set('/audio-gallery/' + id + '.wav', {promise});
    return () => resolve();
  }
  return {state, data, api, engine: context.VabesAudioEngine, context, requests, contexts, sources, profile, hold, idleTick: () => timers[0]()};
}

test('explicit unlock, master mute and per-event gain control the actual source', async () => {
  const h = harness({volume: .4, gesture: false});
  h.profile({roleVolumes: {event: .35, alert: 0}});
  assert.equal(await h.api.unlock(), false);
  assert.equal(h.contexts.length, 0);
  h.state.gesture = true;
  assert.equal(await h.api.unlock(), true);
  assert.equal(h.sources.length, 0, 'unlocking alone must stay silent');
  assert.equal(await h.api.play('alert', {eventId: 'zero-alert'}), false);
  assert.equal(h.requests.length, 0, 'zero-level roles must not even load the clip');
  assert.equal(await h.api.play('event', {eventId: 'event'}), true);
  assert.equal(h.sources.length, 1);
  const gain = h.sources[0].connected;
  assert.equal(gain.gain.value, .35);
  assert.ok(Math.abs(gain.gain.value * gain.connected.gain.value - .14) < 1e-12);
  h.api.setEnabled(false);
  assert.equal(h.sources[0].stopped, true);
  const before = h.requests.length;
  h.state.gesture = false;
  assert.equal(await h.api.previewClip(IDS.alert), false);
  assert.equal(h.requests.length, before);
});

test('closing preview preserves active and pending alerts while cancelling pending preview', async () => {
  const active = harness(); active.profile(); await active.api.unlock();
  assert.equal(await active.api.play('alert', {eventId: 'active-alert'}), true);
  active.api.stopPreview();
  assert.equal(active.sources[0].stopped, undefined);
  assert.equal(active.engine.status.playing, 'alert');
  const releasePreview = active.hold(IDS.event);
  const preview = active.api.previewClip(IDS.event, {volume: .2});
  await flush(); active.api.stopPreview(); releasePreview();
  assert.equal(await preview, false);
  assert.equal(active.sources.length, 1);
  assert.equal(active.sources[0].stopped, undefined);

  const pending = harness(); pending.profile(); await pending.api.unlock();
  const releaseAlert = pending.hold(IDS.alert);
  const alert = pending.api.play('alert', {eventId: 'pending-alert'});
  await flush(); pending.api.stopPreview();
  assert.equal(await pending.api.play('event', {eventId: 'lower-priority'}), false);
  assert.equal(pending.requests.length, 1);
  releaseAlert(); assert.equal(await alert, true);
  assert.equal(pending.sources.length, 1);
  assert.equal(pending.engine.status.playing, 'alert');
});

test('idle playback rechecks native ownership and new work after delayed decoding', async () => {
  for (const change of ['native', 'work']) {
    const h = harness();
    h.profile({idleSound: {enabled: true, clipId: IDS.event, volume: .08, intervalSeconds: 60}});
    await h.api.unlock();
    const release = h.hold(IDS.event);
    h.state.now = 60001; h.idleTick(); await flush();
    assert.equal(h.requests.length, 1, 'an eligible idle request should be waiting for its clip');
    if (change === 'native') h.state.nativeConnected = true;
    else h.data.summary.working = 1;
    release(); await flush();
    assert.equal(h.sources.length, 0, change + ' must cancel the pending idle source');
  }
});

test('concurrent flight requests share one loop that can be stopped', async () => {
  const h = harness(); h.profile({roleVolumes: {flight: .6}}); await h.api.unlock();
  const release = h.hold(IDS.flight);
  const first = h.api.setFlightPlaying(true), second = h.api.setFlightPlaying(true);
  await flush(); release(); await Promise.all([first, second]);
  assert.equal(h.requests.length, 1, 'flight decoding should be shared');
  assert.equal(h.sources.length, 1, 'a second request must reuse the active loop');
  assert.equal(h.sources[0].loop, true);
  assert.ok(Math.abs(h.sources[0].connected.gain.value - .33) < 1e-12);
  assert.equal(await h.api.setFlightPlaying(false), true);
  assert.equal(h.sources[0].stopped, true);
});


test('explicit preview stays audible with muted notifications and leaves preferences unchanged', async () => {
  const h = harness({enabled: false, volume: 0}); h.profile();
  await h.api.unlock();
  assert.equal(await h.api.play('event', {eventId: 'muted-notification'}), false);
  assert.equal(await h.api.previewClip(IDS.event, {volume: .6}), true);
  assert.equal(h.state.enabled, false); assert.equal(h.state.volume, 0);
  assert.equal(h.sources[0].connected.gain.value, .6 * .35);
  assert.equal(h.sources[0].connected.connected, h.contexts[0].destination);
  h.api.setEnabled(false); h.api.setVolume(0);
  assert.equal(h.sources[0].stopped, undefined, 'unchanged polling must not cancel explicit preview');
  h.api.stopPreview(); assert.equal(h.sources[0].stopped, true);
});

test('preview never interrupts an important alert and never starts without a gesture', async () => {
  const h = harness(); h.profile(); await h.api.unlock();
  assert.equal(await h.api.play('alert', {eventId: 'important'}), true);
  assert.equal(await h.api.previewClip(IDS.event), false);
  assert.equal(h.sources[0].stopped, undefined);
  h.sources[0].finish(); h.state.gesture = false;
  assert.equal(await h.api.previewClip(IDS.event), false);
});
