import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../chat-capture-core.js';

test('crop maps CSS pixels once under zoom, DPR and letterboxing', () => {
  for (const dpr of [1, 2]) for (const zoom of [0.75, 1, 1.5, 2]) {
    const box = { left: 11, top: 17, width: 500 * zoom, height: 400 * zoom };
    const bounds = C.contentBounds(box, 1000, 500);
    const result = C.cropRect({ x: bounds.left + 50 * zoom, y: bounds.top + 25 * zoom }, { x: bounds.left + 200 * zoom, y: bounds.top + 100 * zoom }, box, 1000, 500);
    assert.deepEqual(result, { x: 100, y: 50, width: 300, height: 150 }, 'DPR ' + dpr + ', zoom ' + zoom);
  }
});
test('reverse selection clips at image boundaries and rejects letterbox-only/zero selections', () => {
  const box = { left: 0, top: 0, width: 400, height: 400 };
  assert.deepEqual(C.cropRect({ x: 500, y: 500 }, { x: -10, y: -10 }, box, 800, 400), { x: 0, y: 0, width: 800, height: 400 });
  for (const pair of [[{ x: 10, y: 10 }, { x: 50, y: 30 }], [{ x: 100, y: 200 }, { x: 100, y: 210 }]]) assert.throws(() => C.cropRect(...pair, box, 800, 400), /empty-crop/);
});
function captureFixture(surface = 'browser') {
  let captureStops = 0, extraStops = 0, voiceStops = 0, picker = 0, decoded = 0;
  const track = { getSettings: () => ({ displaySurface: surface }), stop: () => captureStops++, getCaptureHandle: () => ({ origin: 'http://local', handle: 'synthetic' }) };
  const stream = { getTracks: () => [track, { stop: () => extraStops++ }], getVideoTracks: () => [track] };
  const voiceTrack = { stop() { voiceStops++; } };
  const options = { secure: true, activated: true, document: { hasFocus: () => true },
    mediaDevices: { getDisplayMedia(options) { assert.equal(options.audio, false); picker++; return Promise.resolve(stream); } },
    decodeFrame: async () => { decoded++; return { width: 800, height: 400, canvas: {}, dispose() {} }; } };
  return { stream, voiceTrack, options, stats: () => ({ captureStops, extraStops, voiceStops, picker, decoded }) };
}
test('capture requests synchronously from activation, freezes once and stops only capture tracks', async () => {
  const f = captureFixture(); const pending = C.captureFrame(f.options);
  assert.equal(f.stats().picker, 1);
  assert.equal((await pending).handle.handle, 'synthetic');
  assert.deepEqual(f.stats(), { captureStops: 1, extraStops: 1, voiceStops: 0, picker: 1, decoded: 1 });
});
test('unsupported context or absent user gesture never opens a picker', async () => {
  for (const changed of [{ secure: false }, { activated: false }, { document: { hasFocus: () => false } }, { mediaDevices: {} }]) {
    const f = captureFixture(); await assert.rejects(C.captureFrame({ ...f.options, ...changed }), /capture-unsupported/); assert.equal(f.stats().picker, 0);
  }
});
test('window/screen/unverifiable surface stops all tracks before any decode', async () => {
  for (const surface of ['monitor', 'window', null]) {
    const f = captureFixture(surface); await assert.rejects(C.captureFrame(f.options), /tab-unverified/);
    assert.equal(f.stats().captureStops, 1); assert.equal(f.stats().extraStops, 1); assert.equal(f.stats().decoded, 0); assert.equal(f.stats().voiceStops, 0);
  }
});
test('denied picker, decode failure and late completion after cancel are bounded', async () => {
  const f = captureFixture(); f.options.decodeFrame = async () => { throw new Error('synthetic decode error'); };
  await assert.rejects(C.captureFrame(f.options), /synthetic/); assert.equal(f.stats().captureStops, 1);
  const denied = captureFixture(); denied.options.mediaDevices.getDisplayMedia = () => Promise.reject({ name: 'NotAllowedError' });
  await assert.rejects(C.captureFrame(denied.options), /capture-cancelled/);
  const late = captureFixture(), controller = new AbortController(); let resolve;
  late.options.mediaDevices.getDisplayMedia = () => new Promise(done => { resolve = done; });
  const pending = C.captureFrame({ ...late.options, signal: controller.signal }); controller.abort();
  await assert.rejects(pending, /capture-cancelled/); resolve(late.stream); await new Promise(done => setImmediate(done));
  assert.equal(late.stats().captureStops, 1); assert.equal(late.stats().decoded, 0);
});
test('abort during decode disposes the late frame and stops capture immediately', async () => {
  const f = captureFixture(), controller = new AbortController(); let decoded, disposed = 0;
  f.options.decodeFrame = () => new Promise(resolve => { decoded = resolve; });
  const pending = C.captureFrame({ ...f.options, signal: controller.signal });
  await new Promise(done => setImmediate(done)); controller.abort(); await assert.rejects(pending, /capture-cancelled/);
  assert.equal(f.stats().captureStops, 1);
  decoded({ width: 10, height: 10, dispose() { disposed++; } }); await new Promise(done => setImmediate(done)); assert.equal(disposed, 1);
});
test('context strips query credentials and never fabricates missing URL or source', () => {
  assert.deepEqual(C.safeContext({ section: 'chats' }), { section: 'chats', url: null, selector: null, source: null, line: null });
  assert.equal(C.safeContext({ url: 'https://example.test/path?token=secret#fragment' }).url, 'https://example.test/path');
  assert.equal(C.safeContext({ url: 'https://user:pass@example.test/', source: '../private' }).url, null);
  assert.equal(C.safeContext({ source: '../private' }).source, null);
});
