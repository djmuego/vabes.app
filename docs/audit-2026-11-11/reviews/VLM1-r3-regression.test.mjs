// Independent review probes: real page code, fake speech and fake HTTP only.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import { createChatsVoiceLatencyTracker } from '../../../app/lib/chats-voice-latency.mjs';
import { createChatsTtsClient, splitChatsSpeech } from '../../../app/lib/chats-tts-client.mjs';

const html = fs.readFileSync(new URL('../../../app/index.html', import.meta.url), 'utf8');
const bundle = html.split('<!-- VABES_CHATS_HUB_START -->')[1].split('<!-- VABES_CHATS_HUB_END -->')[0];
const context = vm.createContext({});
vm.runInContext(bundle.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1], context);
const embeddedFactory = context.VabesChatsHub.createChatsVoiceLatencyTracker;
const bridgeSource = html.slice(html.indexOf('function getChatsTtsBridge(){'), html.indexOf('// A reply belongs to one call'));

function pagePlayback(tracker) {
  let playback;
  const page = vm.createContext({
    CHATS_TTS_BRIDGE: null,
    TOKEN: 'fixture-token',
    chatsVoiceLatencyTracker: () => tracker,
    syncChatsVoiceUi() {},
    VabesChatsHub: { createChatsVoiceIntegration(options) { playback = options.onPlayback; return {}; } },
  });
  vm.runInContext(bridgeSource + '\ngetChatsTtsBridge();', page);
  assert.equal(typeof playback, 'function');
  return playback;
}

test('one multi-chunk reply produces one timing row through real TTS and page handler', async () => {
  const posts = [];
  const events = [];
  const tracker = createChatsVoiceLatencyTracker({
    now: () => 100, getToken: () => 'fixture-token',
    fetch: async (_url, init) => { posts.push(JSON.parse(init.body)); return { ok: true }; },
  });
  const playback = pagePlayback(tracker);
  const client = createChatsTtsClient({
    fetch: async () => { throw new Error('Unexpected network call'); },
    getSettings: () => ({ voice: { provider: 'browser', speakReplies: true } }),
    Utterance: class { constructor(text) { this.text = text; } },
    synthesis: {
      cancel() {}, getVoices: () => [],
      speak(utterance) { queueMicrotask(() => { utterance.onstart?.(); utterance.onend?.(); }); },
    },
    onPlayback(event) { events.push(event.state); playback(event); },
  });
  tracker.mark('recognitionFinal');
  const text = 'x'.repeat(600);
  assert.equal(splitChatsSpeech(text).length, 2);
  try {
    await client.speak(text);
    await new Promise(setImmediate);
    assert.equal(posts.length, 1, JSON.stringify({ events, rows: posts.length }));
  } finally { client.dispose(); }
});

for (const [label, factory] of [['source', createChatsVoiceLatencyTracker], ['embedded', embeddedFactory]]) {
  test(`${label} tracker posts once when idle arrives during pending playing POST`, async () => {
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    const posts = [];
    const tracker = factory({
      now: () => 100, getToken: () => 'fixture-token',
      fetch: async (_url, init) => { posts.push(JSON.parse(init.body)); await gate; return { ok: true }; },
    });
    const playback = pagePlayback(tracker);
    tracker.mark('recognitionFinal');
    playback({ state: 'playing', chunks: 1 });
    playback({ state: 'idle', latencyOutcome: 'ok', chunks: 1 });
    release();
    await new Promise(setImmediate);
    assert.equal(posts.length, 1, JSON.stringify({ rows: posts.length, distinctTurnIds: new Set(posts.map(row => row.turnId)).size }));
  });
}
