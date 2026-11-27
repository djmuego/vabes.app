import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createChatsVoiceController,
  parseChatsWakeCommand,
  isChatsOwnerBargeSpeech,
  isChatsThinkingStopSpeech,
} from './chats-voice-controller.mjs';

function fixture(overrides = {}) {
  const recognitions = [];
  const utterances = [];
  const spoken = [];
  const states = [];
  const listeners = new Map();
  class Recognition {
    constructor() { this.started = 0; this.aborted = 0; recognitions.push(this); }
    start() { this.started += 1; }
    abort() { this.aborted += 1; }
    final(text) {
      this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] });
    }
    interim(text) {
      this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: false })] });
    }
  }
  class Utterance {
    constructor(text) { this.text = text; utterances.push(this); }
  }
  const synthesis = {
    speak(utterance) { spoken.push(utterance); },
    cancel() { this.canceled = (this.canceled || 0) + 1; },
  };
  const document = {
    hidden: false,
    addEventListener(name, fn) { listeners.set(name, fn); },
    removeEventListener(name, fn) { if (listeners.get(name) === fn) listeners.delete(name); },
  };
  const controller = createChatsVoiceController({
    Recognition,
    Utterance,
    synthesis,
    document,
    onState: (state, detail) => states.push([state, detail]),
    onTranscript: async (text) => `Reply to ${text}`,
    bargeIn: 'off',
    ...overrides,
  });
  return { controller, recognitions, utterances, spoken, synthesis, states, listeners, document, Recognition, Utterance };
}

test('one owner gesture starts one microphone and one final transcript creates one spoken reply', async () => {
  const f = fixture();
  assert.deepEqual(f.controller.start(), { ok: true });
  assert.deepEqual(f.controller.start(), { ok: false, error: 'already-active' });
  assert.equal(f.recognitions.length, 1);
  f.recognitions[0].final('  hello   world ');
  f.recognitions[0].final('duplicate');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(f.spoken.length, 1);
  assert.equal(f.spoken[0].text, 'Reply to hello world');
  assert.equal(f.controller.state, 'speaking');
  f.spoken[0].onend();
  assert.equal(f.recognitions.length, 2);
  assert.equal(f.controller.state, 'listening');
  f.controller.dispose();
});

test('dictation keeps listening through several short final phrases until the owner stops it', async () => {
  const heard = [];
  const timers = [];
  const f = fixture({
    onTranscript: async (text) => { heard.push(text); },
    setTimer: (fn) => { timers.push(fn); return fn; },
    clearTimer: () => {},
  });
  assert.deepEqual(f.controller.start({ continueAfterTranscript: true }), { ok: true });
  f.recognitions[0].final('первые слова');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.controller.state, 'listening');
  assert.equal(f.controller.active, true);
  timers.shift()();
  f.recognitions[1].final('после паузы');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(heard, ['первые слова', 'после паузы']);
  assert.equal(f.spoken.length, 0);
  f.controller.stop();
  timers.shift()();
  assert.equal(f.recognitions.length, 2);
  assert.equal(f.controller.state, 'idle');
  f.controller.dispose();
});

test('a second controller cannot claim the same microphone until the first stops', () => {
  const a = fixture();
  const b = fixture();
  assert.equal(a.controller.start().ok, true);
  assert.deepEqual(b.controller.start(), { ok: false, error: 'microphone-in-use' });
  a.controller.stop();
  assert.equal(b.controller.start().ok, true);
  a.controller.dispose();
  b.controller.dispose();
});

test('stop ignores a late model reply and releases speech and microphone', async () => {
  let resolveReply;
  const pending = new Promise((resolve) => { resolveReply = resolve; });
  const f = fixture({ onTranscript: () => pending });
  f.controller.start();
  f.recognitions[0].final('hello');
  await Promise.resolve();
  f.controller.stop();
  resolveReply('late reply');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(f.spoken.length, 0);
  assert.equal(f.controller.state, 'idle');
  assert.equal(f.controller.active, false);
  f.controller.dispose();
});

test('interrupt cancels playback and reopens listening without a second session', () => {
  const f = fixture();
  f.controller.start();
  assert.equal(f.controller.speak('answer').ok, true);
  const canceledBefore = f.synthesis.canceled;
  assert.deepEqual(f.controller.interrupt(), { ok: true });
  assert.equal(f.synthesis.canceled, canceledBefore + 1);
  assert.equal(f.controller.state, 'listening');
  f.spoken[0].onend();
  assert.equal(f.recognitions.length, 2);
  f.controller.dispose();
});

test('mic mute keeps the call session but stops recognition until unmuted', () => {
  const f = fixture();
  f.controller.start();
  assert.equal(f.recognitions.length, 1);
  assert.deepEqual(f.controller.setMicMuted(true), { ok: true, muted: true });
  assert.equal(f.controller.state, 'mic-off');
  assert.equal(f.controller.active, true);
  assert.deepEqual(f.controller.setMicMuted(false), { ok: true, muted: false });
  assert.equal(f.controller.state, 'listening');
  assert.equal(f.recognitions.length, 2);
  f.controller.dispose();
});

test('unsupported browsers fail explicitly; page hide and dispose stop recording', () => {
  const unsupported = createChatsVoiceController({ onTranscript() {} });
  assert.deepEqual(unsupported.start(), { ok: false, error: 'unsupported' });
  unsupported.dispose();

  const f = fixture();
  f.controller.start();
  f.document.hidden = true;
  f.listeners.get('visibilitychange')();
  assert.equal(f.controller.active, false);
  assert.equal(f.recognitions[0].aborted, 1);
  f.controller.dispose();
  assert.equal(f.listeners.size, 0);
});

test('wake parser accepts Vibes and Vabes variants only at utterance start', () => {
  const names = ['vibes', 'vabes', 'vibe', 'вайбис', 'вабес', 'вайб'];
  assert.deepEqual(parseChatsWakeCommand('Вайбис, что с проектами?', names), {
    wakeName: 'вайбис', command: 'что с проектами?',
  });
  assert.deepEqual(parseChatsWakeCommand('Hey Vabes: status', names), {
    wakeName: 'vabes', command: 'status',
  });
  assert.deepEqual(parseChatsWakeCommand('Vibe. Vibe.', names), {
    wakeName: 'vibe', command: '',
  });
  assert.deepEqual(parseChatsWakeCommand('Вайб, что происходит?', names), {
    wakeName: 'вайб', command: 'что происходит?',
  });
  assert.equal(parseChatsWakeCommand('новости про Vibes', names), null);
  assert.equal(parseChatsWakeCommand('vibescript', names), null);
});

test('wake mode ignores ordinary speech then routes one call-sign request to the chat', async () => {
  const heard = [];
  const wake = [];
  const timers = [];
  const f = fixture({
    wakeNames: ['вайбис', 'вабес'],
    onWake: (match) => wake.push(match),
    onTranscript: async (text) => { heard.push(text); return 'Ответ'; },
    setTimer: (fn) => { timers.push(fn); return fn; },
    clearTimer: () => {},
  });
  assert.deepEqual(f.controller.start({ wakeOnly: true }), { ok: true });
  assert.equal(f.controller.state, 'wake-listening');
  f.recognitions[0].final('обычный разговор');
  assert.equal(heard.length, 0);
  timers.shift()();
  f.recognitions[1].final('Вайбис, что происходит?');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(wake.length, 1);
  assert.deepEqual(heard, ['что происходит?']);
  assert.equal(f.spoken[0].text, 'Ответ');
  assert.equal(f.controller.wakeOnly, false);
  f.controller.dispose();
});

test('bare call-sign greets once, then listens for the next utterance', async () => {
  const heard = [];
  const f = fixture({
    wakeNames: ['вабес'],
    onTranscript: async (text) => { heard.push(text); return 'Ответ'; },
  });
  f.controller.start({ wakeOnly: true });
  f.recognitions[0].final('Вабес');
  assert.equal(f.controller.wakeOnly, false);
  assert.equal(f.spoken[0].text, 'Слушаю.');
  assert.equal(f.controller.state, 'speaking');
  f.spoken[0].onend();
  f.recognitions[1].final('Как дела у проектов?');
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(heard, ['Как дела у проектов?']);
  f.controller.dispose();
});

test('owner barge helpers ignore echo of spoken text and accept stop words', () => {
  const spoken = 'Цикл восемь уже запущен и работает.';
  assert.equal(isChatsOwnerBargeSpeech('цикл восемь', spoken), false);
  assert.equal(isChatsOwnerBargeSpeech('Подожди, а что с циклом девять?', spoken), true);
  assert.equal(isChatsOwnerBargeSpeech('стоп', spoken), true);
  assert.equal(isChatsOwnerBargeSpeech('стоп', 'Скажи стоп и подожди'), false);
  assert.equal(isChatsOwnerBargeSpeech('одно', spoken), false);
  assert.equal(isChatsThinkingStopSpeech('Стоп'), true);
  assert.equal(isChatsThinkingStopSpeech('просто болтовня'), false);
});

test('voice barge during speaking cancels synthesis once and keeps the same recognition phrase', async () => {
  const heard = [];
  const f = fixture({ bargeIn: 'voice', onTranscript: async (text) => { heard.push(text); return 'ok'; } });
  f.controller.start();
  f.recognitions[0].final('вопрос');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(f.controller.speak('Длинный ответ про цикл восемь и девять.').ok, true);
  await new Promise((resolve) => setImmediate(resolve));
  const bargeRec = f.recognitions[f.recognitions.length - 1];
  assert.ok(bargeRec);
  assert.equal(bargeRec.interimResults, true);
  const canceledBefore = f.synthesis.canceled || 0;
  bargeRec.interim('подожди новый вопрос');
  assert.equal(f.synthesis.canceled, canceledBefore + 1);
  assert.equal(f.controller.state, 'listening');
  bargeRec.final('подожди новый вопрос');
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(heard, ['вопрос', 'подожди новый вопрос']);
  f.controller.dispose();
});

test('thinking stop word silences the late reply but keeps it in the chat flow', async () => {
  let resolveReply;
  const pending = new Promise((resolve) => { resolveReply = resolve; });
  const f = fixture({ bargeIn: 'voice', onTranscript: () => pending });
  f.controller.start();
  f.recognitions[0].final('длинный запрос');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(f.controller.state, 'thinking');
  assert.ok(f.recognitions[1]);
  f.recognitions[1].final('стоп');
  resolveReply('поздний ответ');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(f.spoken.length, 0);
  assert.equal(f.controller.state, 'listening');
  f.controller.dispose();
});

test('thinking stop on interim then final does not send stop to the architect', async () => {
  const heard = [];
  let resolveReply;
  const pending = new Promise((resolve) => { resolveReply = resolve; });
  const f = fixture({ bargeIn: 'voice', onTranscript: async (text) => { heard.push(text); return pending; } });
  f.controller.start();
  f.recognitions[0].final('длинный запрос');
  await new Promise((resolve) => setImmediate(resolve));
  f.recognitions[1].interim('стоп');
  f.recognitions[1].final('стоп');
  resolveReply('ok');
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(heard, ['длинный запрос']);
  assert.equal(f.spoken.length, 0);
  f.controller.dispose();
});

test('other speech during thinking is ignored', async () => {
  const heard = [];
  let resolveReply;
  const pending = new Promise((resolve) => { resolveReply = resolve; });
  const f = fixture({ bargeIn: 'voice', onTranscript: async (text) => { heard.push(text); return pending; } });
  f.controller.start();
  f.recognitions[0].final('длинный запрос');
  await new Promise((resolve) => setImmediate(resolve));
  f.recognitions[1].final('просто болтовня');
  resolveReply('ok');
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(heard, ['длинный запрос']);
  f.controller.dispose();
});

test('tap interrupt in thinking ends recognition and accepts a new phrase', async () => {
  const heard = [];
  let resolveReply;
  const pending = new Promise((resolve) => { resolveReply = resolve; });
  const f = fixture({ bargeIn: 'voice', onTranscript: async (text) => { heard.push(text); return pending; } });
  f.controller.start();
  f.recognitions[0].final('один');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(f.controller.interrupt().ok, true);
  resolveReply('late');
  await new Promise((resolve) => setImmediate(resolve));
  const n = f.recognitions.length;
  f.recognitions[n - 1].final('два');
  resolveReply('ok');
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(heard, ['один', 'два']);
  f.controller.dispose();
});

test('voice barge ignores a substring of the spoken reply at controller level', async () => {
  const heard = [];
  const f = fixture({
    bargeIn: 'voice',
    onTranscript: async (text) => { heard.push(text); return 'Цикл восемь уже запущен.'; },
  });
  f.controller.start();
  f.recognitions[0].final('вопрос');
  await new Promise((resolve) => setImmediate(resolve));
  f.controller.speak('Цикл восемь уже запущен и работает.');
  await new Promise((resolve) => setImmediate(resolve));
  const idx = f.recognitions.length - 1;
  const canceledBefore = f.synthesis.canceled || 0;
  f.recognitions[idx].interim('цикл восемь');
  f.recognitions[idx].interim('Цикл, Восемь!');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(heard.length, 1);
  assert.equal(f.controller.state, 'speaking');
  assert.equal(f.synthesis.canceled || 0, canceledBefore);
  f.controller.dispose();
});

test('thinking stop does not suppress the next request when replies resolve out of order', async () => {
  const heard = [];
  let resolveFirst;
  let resolveSecond;
  let turn = 0;
  const f = fixture({
    bargeIn: 'voice',
    onTranscript: async (text) => {
      heard.push(text);
      if (turn === 0) { turn += 1; return new Promise((resolve) => { resolveFirst = resolve; }); }
      return new Promise((resolve) => { resolveSecond = resolve; });
    },
  });
  try {
    f.controller.start();
    f.recognitions[0].final('запрос A');
    await new Promise((resolve) => setImmediate(resolve));
    f.recognitions[1].final('стоп');
    await new Promise((resolve) => setImmediate(resolve));
    f.recognitions[f.recognitions.length - 1].final('запрос B');
    await new Promise((resolve) => setImmediate(resolve));
    resolveSecond('reply B');
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(heard, ['запрос A', 'запрос B']);
    assert.equal(f.spoken.length, 1);
    assert.equal(f.spoken[0].text, 'reply B');
    resolveFirst('reply A');
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(f.spoken.length, 1);
  } finally {
    f.controller.dispose();
  }
});

test('thinking tap does not suppress the next spoken reply', async () => {
  const heard = [];
  let resolveFirst;
  let resolveSecond;
  let turn = 0;
  const f = fixture({
    bargeIn: 'voice',
    onTranscript: async (text) => {
      heard.push(text);
      if (turn === 0) { turn += 1; return new Promise((resolve) => { resolveFirst = resolve; }); }
      return new Promise((resolve) => { resolveSecond = resolve; });
    },
  });
  try {
    f.controller.start();
    f.recognitions[0].final('один');
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(f.controller.interrupt().ok, true);
    await new Promise((resolve) => setImmediate(resolve));
    resolveFirst('late');
    await new Promise((resolve) => setImmediate(resolve));
    f.recognitions[f.recognitions.length - 1].final('два');
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(typeof resolveSecond, 'function');
    resolveSecond('ok');
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(heard, ['один', 'два']);
    assert.equal(f.spoken.length, 1);
  } finally {
    f.controller.dispose();
  }
});

test('barge off keeps single recognition path while speaking', async () => {
  const f = fixture({ bargeIn: 'off' });
  f.controller.start();
  f.recognitions[0].final('вопрос');
  await new Promise((resolve) => setImmediate(resolve));
  f.controller.speak('ответ');
  assert.equal(f.recognitions.length, 1);
  f.controller.dispose();
});

test("tap barge mode ignores voice but interrupt still stops speaking", async () => {
  const f = fixture({ bargeIn: 'tap' });
  f.controller.start();
  f.recognitions[0].final('вопрос');
  await new Promise((resolve) => setImmediate(resolve));
  f.controller.speak('ответ про цикл');
  assert.equal(f.recognitions.length, 1);
  assert.deepEqual(f.controller.interrupt(), { ok: true });
  f.controller.dispose();
});
