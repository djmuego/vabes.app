// Exercise the actual page callback and TTS client with fake speech and HTTP.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import { createChatsVoiceLatencyTracker } from './chats-voice-latency.mjs';
import { createChatsTtsClient, splitChatsSpeech } from './chats-tts-client.mjs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const bundle = html.split('<!-- VABES_CHATS_HUB_START -->')[1].split('<!-- VABES_CHATS_HUB_END -->')[0];
const context = vm.createContext({});
vm.runInContext(bundle.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1], context);
const embeddedFactory = context.VabesChatsHub.createChatsVoiceLatencyTracker;
const bridgeSource = html.slice(html.indexOf('function getChatsTtsBridge(){'), html.indexOf('// A reply belongs to one call'));
const flush = () => new Promise(setImmediate);

function pagePlayback(tracker) {
  let playback;
  const page = vm.createContext({
    CHATS_TTS_BRIDGE: null, CHATS_VOICE_ERROR: '', TOKEN: 'fixture-token',
    chatsVoiceLatencyTracker: () => tracker,
    syncChatsVoiceUi() {},
    VabesChatsHub: { createChatsVoiceIntegration(options) { playback = options.onPlayback; return {}; } },
  });
  vm.runInContext(bridgeSource + '\ngetChatsTtsBridge();', page);
  assert.equal(typeof playback, 'function');
  return playback;
}

function fixture(factory) {
  const posts = [];
  const releases = [];
  const tracker = factory({
    now: () => 100, getToken: () => 'fixture-token',
    fetch: (_url, init) => {
      posts.push(JSON.parse(init.body));
      return new Promise(resolve => releases.push(() => resolve({ ok: true })));
    },
  });
  return { tracker, posts, releases, playback: pagePlayback(tracker) };
}

for (const [label, factory] of [['source', createChatsVoiceLatencyTracker], ['embedded', embeddedFactory]]) {
  for (const ending of ['completed', 'canceled', 'error']) {
    test(`${label}: multiple preparing chunks and ${ending} post one row while HTTP is pending`, async () => {
      const { tracker, posts, releases, playback } = fixture(factory);
      const events = [];
      let spoken = 0;
      const client = createChatsTtsClient({
        fetch: async () => { throw new Error('Unexpected network call'); },
        getSettings: () => ({ voice: { provider: 'browser', speakReplies: true } }),
        Utterance: class { constructor(text) { this.text = text; } },
        synthesis: {
          cancel() {}, getVoices: () => [],
          speak(utterance) {
            const chunk = ++spoken;
            queueMicrotask(() => {
              if (chunk === 2 && ending === 'canceled') { client.cancel(); return; }
              if (chunk === 2 && ending === 'error') { utterance.onerror?.({ error: 'synthesis-failed' }); return; }
              utterance.onstart?.();
              utterance.onend?.();
            });
          },
        },
        onPlayback(event) { events.push(event.state); playback(event); },
      });
      const text = 'x'.repeat(600);
      assert.equal(splitChatsSpeech(text).length, 2);
      tracker.mark('recognitionFinal');
      const firstId = tracker.turnId;
      try {
        if (ending === 'error') await assert.rejects(client.speak(text));
        else assert.equal((await client.speak(text)).status, ending);
        assert.equal(events.filter(state => state === 'preparing').length, 3);
        assert.equal(spoken, 2);
        assert.equal(posts.length, 1, JSON.stringify({ events, posts }));
        assert.equal(posts[0].turnId, firstId);
        assert.equal(posts[0].outcome, 'ok');
        assert.equal(posts[0].ttsChunks, 2);
        assert.equal(tracker.turnId, null);

        // Completion of the first HTTP request must not erase a later voice turn.
        tracker.mark('recognitionFinal');
        const nextId = tracker.turnId;
        assert.notEqual(nextId, firstId);
        releases[0]();
        await flush();
        assert.equal(tracker.turnId, nextId);
        await client.speak('next reply');
        assert.equal(posts.length, 2);
        assert.equal(posts[1].turnId, nextId);
      } finally {
        client.dispose();
        releases.forEach(release => release());
        await flush();
      }
    });
  }

  test(`${label}: playing then idle consumes the turn synchronously before HTTP completes`, async () => {
    const { tracker, posts, releases, playback } = fixture(factory);
    tracker.mark('recognitionFinal');
    const id = tracker.turnId;
    try {
      playback({ state: 'playing', chunks: 1 });
      assert.equal(tracker.turnId, null);
      playback({ state: 'idle', latencyOutcome: 'ok', chunks: 1 });
      assert.equal(posts.length, 1);
      assert.equal(posts[0].turnId, id);
    } finally { releases.forEach(release => release()); await flush(); }
  });

  test(`${label}: preparing without voice recognition does not create a timing turn`, async () => {
    const { tracker, posts, releases, playback } = fixture(factory);
    try {
      playback({ state: 'preparing' });
      playback({ state: 'playing', chunks: 1 });
      playback({ state: 'idle', latencyOutcome: 'ok' });
      assert.equal(tracker.turnId, null);
      assert.equal(posts.length, 0);
    } finally { releases.forEach(release => release()); await flush(); }
  });

  for (const [state, outcome] of [['idle', 'cancel'], ['error', 'fail']]) {
    test(`${label}: ${outcome} before first sound records the open turn once`, async () => {
      const { tracker, posts, releases, playback } = fixture(factory);
      tracker.mark('recognitionFinal');
      try {
        playback({ state: 'preparing' });
        playback({ state, latencyOutcome: outcome });
        playback({ state, latencyOutcome: outcome });
        assert.equal(posts.length, 1);
        assert.equal(posts[0].outcome, outcome);
        assert.equal(posts[0].dPlayingMs, undefined);
      } finally { releases.forEach(release => release()); await flush(); }
    });
  }
}
