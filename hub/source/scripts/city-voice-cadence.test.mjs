import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const source = fs.readFileSync(new URL('../src/live/cityPerformance.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  fileName: 'cityPerformance.ts',
}).outputText;
const STORAGE_KEY = 'vabes.hub.city-performance.v1';
const HEROES = ['01-vabes', '02-bid', '03-ada', '04-ori', '05-evi', '06-sofa', '07-pip', '08-patch', '09-adam'];

function fixture(saved = {}, options = {}) {
  let now = 0, timerId = 0, busyUntil = 0, activeChannel = null;
  const timers = new Map(), events = new Map(), storage = new Map();
  const samples = [], levels = [], bubbles = [], activeBubbles = new Set();
  let maxBubbles = 0, overlap = false;
  storage.set(STORAGE_KEY, JSON.stringify({
    version: 3, style: 'playful', ambience: 'lively', speechFrequency: 100,
    thoughts: true, workOnly: false, speech: false, sceneSounds: false,
    humanVolume: 20, sceneVolume: 20, fictional: true, fictionalVolume: 20, crew: 'all', ...saved,
  }));
  const add = (name, fn) => { const values = events.get(name) ?? []; values.push(fn); events.set(name, values); };
  const setTimer = (fn, delay = 0) => { const id = ++timerId; timers.set(id, { at: now + Math.max(0, Number(delay) || 0), fn }); return id; };
  const document = { hidden: false, addEventListener: add };
  const stop = channel => {
    if (channel && channel !== activeChannel) return;
    if (samples.length && samples.at(-1).end > now) samples.at(-1).end = now;
    busyUntil = Math.min(busyUntil, now + 340); activeChannel = null;
  };
  const play = (channel, heroId, text) => {
    if (document.hidden) return 'unavailable';
    if (now < busyUntil || options.stalledAudio) return 'busy';
    if (samples.length && samples.at(-1).end > now) overlap = true;
    const duration = options.clipDuration ?? 700;
    samples.push({ channel, heroId, text, at: now, end: now + duration });
    busyUntil = now + duration + 340; activeChannel = channel;
    return 'spoken';
  };
  const dialect = {
    armCityDialect: async () => options.arm ? options.arm() : true,
    hasCityDialectAudio: () => true, hasCityHumanRecordings: () => true,
    isCityDialectBusy: () => options.stalledAudio || now < busyUntil,
    cityAudioWaitMs: () => options.stalledAudio ? 1000 : Math.max(0, busyUntil - now),
    pickCityDialect: cue => ({ text: cue.reply ? 'ву-пи' : 'тик-ви' }),
    playCityRecordedDialect: heroId => play('fictional', heroId),
    playCityHumanClip: (heroId, text) => play('human', heroId, text),
    playCityChirp: () => play('fictional', 'chirp'),
    playCitySceneSound: name => play('scene', name),
    previewCityHumanText: (heroId, text) => text,
    setCityDialectVolume: level => { levels.push(['fictional', level]); if (level === 0) stop('fictional'); },
    setCitySoundVolume: (channel, level) => { levels.push([channel, level]); if (level === 0) stop(channel); },
    stopCityDialect: stop,
  };
  const dialogue = {
    CITY_STYLES: { playful: 'С юмором', respectful: 'Уважительно', professional: 'По делу' },
    cityHero: id => HEROES.includes(id) ? { name: id, pitch: 1 } : undefined,
    localCityRoleLine: () => 'Проверяю.',
    pickCityLine: cue => ({ text: cue.action === 'projectWork' ? 'На площадке.' : cue.reply ? 'Понял, отвечаю.' : 'Проверим вместе.', tip: false }),
  };
  const module = { exports: {} };
  const context = {
    module, exports: module.exports, console, performance: { now: () => now },
    window: { setTimeout: setTimer, clearTimeout: id => timers.delete(id), addEventListener: add,
      localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) } },
    document, setTimeout: setTimer, clearTimeout: id => timers.delete(id), queueMicrotask,
    require(name) {
      if (name === './cityVoiceBank') return {};
      if (name === './cityDialogue') return dialogue;
      if (name === './cityDialect') return dialect;
      throw new Error(`Unexpected dependency: ${name}`);
    },
  };
  vm.runInNewContext(code, context, { filename: 'cityPerformance.test-runtime.js' });
  const api = module.exports;
  for (const hero of HEROES) api.subscribeCityThought(hero, line => {
    if (line) activeBubbles.add(hero); else activeBubbles.delete(hero);
    maxBubbles = Math.max(maxBubbles, activeBubbles.size);
    bubbles.push({ hero, line, at: now });
  });
  async function flush() { for (let i = 0; i < 12; i++) await Promise.resolve(); }
  async function advance(ms) {
    const target = now + ms;
    await flush();
    let runs = 0;
    while (true) {
      const next = [...timers].filter(([, timer]) => timer.at <= target).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      assert.ok(++runs < 1000, 'bounded scheduler');
      now = next[1].at; timers.delete(next[0]); next[1].fn(); await flush();
    }
    now = target; await flush();
  }
  return { api, samples, levels, bubbles, storage, timers, document, advance, flush,
    event: name => { for (const fn of events.get(name) ?? []) fn({}); },
    get maxBubbles() { return maxBubbles; }, get overlap() { return overlap; }, get now() { return now; },
    close() { api.stopCityConversationPreview?.(); document.hidden = true; for (const fn of events.get('visibilitychange') ?? []) fn(); },
  };
}

const peer = { heroId: '07-pip', partnerId: '08-patch', kind: 'peer', action: 'canteenToast' };

test('frequency strengthens the full range without changing saved volume or sound choices', () => {
  const f = fixture({ speechFrequency: 35, fictionalVolume: 0, humanVolume: 0, speech: false, fictional: false });
  try {
    for (const ambience of ['focus', 'lively']) {
      const values = [0, 25, 50, 75, 100].map(speechFrequency => f.api.citySpeechInterval({ ambience, speechFrequency }));
      assert.ok(values.every(value => Number.isFinite(value) && value > 0));
      assert.ok(values.every((value, index) => index === 0 || value < values[index - 1]));
      assert.ok(values.at(-1) < (ambience === 'focus' ? 9000 : 5000));
    }
    f.api.setCityPreferences({ speechFrequency: 100 });
    const current = f.api.getCityPreferences();
    assert.equal(current.fictionalVolume, 0); assert.equal(current.humanVolume, 0);
    assert.equal(current.speech, false); assert.equal(current.fictional, false);
    assert.equal(JSON.parse(f.storage.get(STORAGE_KEY)).speechFrequency, 100);
  } finally { f.close(); }
});

test('fictional-only peers answer each other without simultaneous audio or bubbles', async () => {
  const f = fixture();
  try {
    assert.ok(f.api.emitCityCue(peer));
    assert.equal(f.samples.length, 1); assert.equal(f.samples[0].channel, 'fictional');
    await f.advance(12000);
    assert.equal(f.samples.length, 2);
    assert.deepEqual(f.samples.map(sample => sample.heroId), ['07-pip', '08-patch']);
    assert.ok(f.samples[1].at >= f.samples[0].end + 340);
    assert.equal(f.overlap, false); assert.equal(f.maxBubbles, 1);
  } finally { f.close(); }
});

test('a paired work animation keeps its fictional response with human speech enabled', async () => {
  const f = fixture({ speech: true });
  try {
    const result = f.api.emitCityCue({heroId:'03-ada',partnerId:'08-patch',kind:'work',action:'projectWork',sceneAction:'pairCode',projectName:'Fixture'});
    assert.ok(result);
    await f.advance(12000);
    assert.deepEqual(f.samples.map(sample => [sample.heroId,sample.channel]), [['03-ada','fictional'],['08-patch','fictional']]);
    assert.equal(f.overlap,false);
    assert.equal(f.maxBubbles,1);
    assert.ok(f.bubbles.some(item => item.hero==='03-ada' && item.line));
    assert.ok(f.bubbles.some(item => item.hero==='08-patch' && item.line));
  } finally { f.close(); }
});

test('social chatter keeps fictional identity when human speech is also enabled', async () => {
  const f = fixture({ speech: true });
  try {
    f.api.emitCityCue(peer); await f.advance(12000);
    assert.deepEqual(f.samples.map(sample => sample.channel), ['fictional', 'fictional']);
    f.api.emitCityCue({ heroId: '03-ada', kind: 'fixed', action: 'repair', projectName: 'Fixture' });
    assert.equal(f.samples.at(-1).channel, 'human');
  } finally { f.close(); }
});

test('hiding thought bubbles preserves the fictional call-and-response channel', async () => {
  const f = fixture({ thoughts: false });
  try {
    f.api.emitCityCue(peer); await f.advance(12000);
    assert.deepEqual(f.samples.map(sample => sample.heroId), ['07-pip', '08-patch']);
    assert.equal(f.bubbles.filter(item => item.line).length, 0);
  } finally { f.close(); }
});

test('two-hero preview waits for the actual shared audio gap and settles after both clips', async () => {
  const f = fixture({}, { clipDuration: 2300 });
  try {
    let result;
    const preview = f.api.previewCityConversation('07-pip').then(value => { result = value; });
    await f.flush(); assert.equal(f.samples.length, 1); assert.equal(result, undefined);
    await f.advance(2200); assert.equal(f.samples.length, 1);
    await f.advance(12000); await preview;
    assert.equal(result, 'spoken'); assert.equal(f.samples.length, 2);
    assert.notEqual(f.samples[0].heroId, f.samples[1].heroId);
    assert.ok(f.samples[1].at >= f.samples[0].end + 340);
    assert.equal(f.overlap, false);
  } finally { f.close(); }
});

for (const how of ['stop', 'hidden', 'off', 'zero']) {
  test(`preview cancellation on ${how} cannot leak a delayed partner reply`, async () => {
    const f = fixture();
    try {
      const preview = f.api.previewCityConversation('07-pip'); await f.flush();
      assert.equal(f.samples.length, 1);
      if (how === 'stop') f.api.stopCityConversationPreview();
      if (how === 'hidden') { f.document.hidden = true; f.event('visibilitychange'); }
      if (how === 'off') f.api.setCityPreferences({ fictional: false });
      if (how === 'zero') f.api.setCityPreferences({ fictionalVolume: 0 });
      await f.advance(15000);
      assert.equal(await preview, 'canceled'); assert.equal(f.samples.length, 1);
      assert.equal(f.timers.size, 0);
    } finally { f.close(); }
  });
}

test('a new preview invalidates the old pair while regular map cues stay out of the preview', async () => {
  const f = fixture();
  try {
    const first = f.api.previewCityConversation('07-pip'); await f.flush();
    assert.equal(f.api.emitCityCue({ ...peer, manual: true }), null);
    const second = f.api.previewCityConversation('03-ada'); await f.flush();
    await f.advance(15000);
    assert.equal(await first, 'canceled'); assert.equal(await second, 'spoken');
    assert.equal(f.samples.filter(sample => sample.heroId === '07-pip').length, 1);
    assert.equal(f.overlap, false);
  } finally { f.close(); }
});

test('zero volume or fictional speech off cannot start a preview or override settings', async () => {
  for (const saved of [{ fictionalVolume: 0 }, { fictional: false }]) {
    const f = fixture(saved);
    try {
      assert.equal(await f.api.previewCityConversation('07-pip'), 'unavailable');
      assert.equal(f.samples.length, 0);
      assert.equal(f.api.getCityPreferences().fictionalVolume, saved.fictionalVolume ?? 20);
      assert.equal(f.api.getCityPreferences().fictional, saved.fictional ?? true);
    } finally { f.close(); }
  }
});

test('preview does not wait forever when the shared channel stays busy', async () => {
  const f = fixture({}, { stalledAudio: true });
  try {
    let result;
    f.api.previewCityConversation('07-pip').then(value => { result = value; });
    await f.advance(45000);
    assert.ok(['busy', 'unavailable', 'canceled'].includes(result));
    assert.equal(f.samples.length, 0); assert.equal(f.timers.size, 0);
  } finally { f.close(); }
});

test('canceling a pending decoder settles immediately and a late decoder cannot start sound', async () => {
  let resolveArm;
  const f = fixture({}, { arm: () => new Promise(resolve => { resolveArm = resolve; }) });
  try {
    let result;
    const pending = f.api.previewCityConversation('07-pip').then(value => { result = value; });
    await f.flush(); f.api.stopCityConversationPreview(); await f.flush();
    assert.equal(result, 'canceled');
    resolveArm(true); await f.advance(15000); await pending;
    assert.equal(f.samples.length, 0); assert.equal(f.timers.size, 0);
  } finally { f.close(); }
});

test('preparation has a finite deadline when the decoder never resolves', async () => {
  const f = fixture({}, { arm: () => new Promise(() => {}) });
  try {
    let result;
    f.api.previewCityConversation('07-pip').then(value => { result = value; });
    await f.advance(45000);
    assert.ok(['unavailable', 'canceled'].includes(result));
    assert.equal(f.samples.length, 0); assert.equal(f.timers.size, 0);
  } finally { f.close(); }
});

test('priority events interrupt a preview but wait for its quiet gap before speaking exactly once', async () => {
  const f = fixture({ speech: true });
  const event = { heroId: '03-ada', kind: 'deployed', action: 'deploy', projectName: 'Fixture' };
  try {
    const preview = f.api.previewCityConversation('07-pip'); await f.flush();
    assert.equal(f.samples.length, 1);
    assert.equal(f.api.emitCityCue(event), null);
    assert.equal(await preview, 'canceled');
    await f.advance(300); assert.equal(f.samples.length, 1);
    await f.advance(1000);
    assert.deepEqual(f.samples.map(sample => [sample.channel, sample.heroId]), [['fictional', '07-pip'], ['human', '03-ada']]);
    assert.ok(f.samples[1].at >= f.samples[0].end + 340);
    assert.equal(f.api.emitCityCue(event), null);
    await f.advance(10000);
    assert.equal(f.samples.length, 2); assert.equal(f.overlap, false); assert.equal(f.maxBubbles, 1);
    assert.equal(f.timers.size, 0);
  } finally { f.close(); }
});

test('priority voice queue also respects cadence and advances when bubbles are disabled', async () => {
  const f = fixture({ speech: true, fictional: false, thoughts: false });
  try {
    f.api.emitCityCue({ heroId: '01-vabes', kind: 'fixed', projectName: 'First' });
    f.api.emitCityCue({ heroId: '03-ada', kind: 'deployed', projectName: 'Second' });
    f.api.emitCityCue({ heroId: '05-evi', kind: 'complete', projectName: 'Third' });
    await f.advance(12000);
    assert.equal(f.samples.length, 3);
    assert.deepEqual(f.samples.map(sample => sample.heroId), ['01-vabes', '05-evi', '03-ada']);
    assert.ok(f.samples.slice(1).every((sample, index) => sample.at - f.samples[index].at >= 2000));
    assert.equal(f.overlap, false); assert.equal(f.bubbles.filter(item => item.line).length, 0);
    assert.equal(f.timers.size, 0);
  } finally { f.close(); }
});

test('queued priority events expire rather than replay stale, and expiry does not consume event cooldown', async () => {
  const state = { stalledAudio: true };
  const f = fixture({ speech: true }, state);
  const event = { heroId: '03-ada', kind: 'deployed', projectName: 'Expired' };
  try {
    f.api.emitCityCue(event);
    await f.advance(60000);
    assert.equal(f.samples.length, 0); assert.equal(f.timers.size, 0);
    state.stalledAudio = false;
    await f.advance(10000); assert.equal(f.samples.length, 0);
    assert.ok(f.api.emitCityCue(event));
    assert.equal(f.samples.length, 1);
  } finally { f.close(); }
});

test('priority queue stays bounded during an audio stall', async () => {
  const state = { stalledAudio: true };
  const f = fixture({ speech: true, fictional: false, thoughts: false }, state);
  try {
    for (let i = 0; i < 20; i++) f.api.emitCityCue({ heroId: '03-ada', kind: 'deployed', projectName: `Project ${i}` });
    assert.equal(f.timers.size, 1);
    state.stalledAudio = false;
    await f.advance(30000);
    assert.equal(f.samples.length, 8);
    assert.equal(f.overlap, false); assert.equal(f.timers.size, 0);
  } finally { f.close(); }
});

test('ambient scenes cannot steal the channel from a queued real event', async () => {
  const f = fixture({ speech: true, fictional: false, thoughts: false });
  try {
    f.api.emitCityCue({ heroId: '01-vabes', kind: 'work', manual: true });
    f.api.emitCityCue({ heroId: '03-ada', kind: 'deployed', projectName: 'Release' });
    await f.advance(1500);
    assert.equal(f.api.emitCityCue({ ...peer, manual: true }), null);
    await f.advance(3000);
    assert.deepEqual(f.samples.map(sample => sample.heroId), ['01-vabes', '03-ada']);
    assert.equal(f.timers.size, 0);
  } finally { f.close(); }
});

for (const how of ['hidden', 'off', 'dismiss', 'workOnly']) {
  test(`priority delayed by preview cannot leak after ${how}`, async () => {
    const f = fixture({ speech: true });
    try {
      const preview = f.api.previewCityConversation('07-pip'); await f.flush();
      f.api.emitCityCue({ heroId: '03-ada', kind: 'deployed', projectName: 'Pending' });
      if (how === 'hidden') { f.document.hidden = true; f.event('visibilitychange'); }
      if (how === 'off') f.api.setCityPreferences({ speech: false, fictional: false, sceneSounds: false, thoughts: false });
      if (how === 'dismiss') f.api.dismissCityHeroCues('03-ada');
      if (how === 'workOnly') f.api.setCityPreferences({ workOnly: true });
      await f.advance(12000);
      assert.equal(await preview, 'canceled'); assert.equal(f.samples.length, 1);
      assert.equal(f.timers.size, 0);
    } finally { f.close(); }
  });
}

test('work animations keep neutral captions and physical scene sounds without a human clip', () => {
  for (const sceneAction of ['hammer', 'saw', 'drill', 'weld']) {
    const f = fixture({ speech: true, fictional: false, sceneSounds: true });
    try {
      const line = f.api.emitCityCue({ heroId: '03-ada', kind: 'work', action: 'projectWork', sceneAction });
      assert.equal(line.text, 'На площадке.');
      assert.equal(f.samples.length, 1);
      assert.equal(f.samples[0].channel, 'scene');
      assert.equal(f.samples[0].heroId, sceneAction === 'weld' ? 'welding' : sceneAction);
    } finally { f.close(); }
  }
});

test('physical scene sounds continue to obey mute and professional settings', () => {
  for (const saved of [{ sceneSounds: false }, { sceneVolume: 0 }, { style: 'professional' }]) {
    const f = fixture({ speech: false, fictional: false, sceneSounds: true, ...saved });
    try {
      f.api.emitCityCue({ heroId: '03-ada', kind: 'work', action: 'projectWork', sceneAction: 'drill' });
      assert.equal(f.samples.length, 0);
    } finally { f.close(); }
  }
});

const lane = (id, inIteration = false, parentId = 'project:alpha') => ({ id, parentId, inIteration });
const binding = (heroId, laneId, projectId = 'project:alpha') => ({ heroId, laneId, projectId });
const activeWorkPreferences = { speech: true, fictional: false, thoughts: false };
const ada = binding('03-ada', 'lane:1');
const patch = binding('08-patch', 'lane:2');
const assigned = [ada, patch];
const activeSnapshot = () => [lane('lane:1', true), lane('lane:2', true)];

test('only a new active lane with a matching hero and project can speak', async () => {
  for (const bindings of [[], [binding('03-ada', 'lane:9')], [binding('03-ada', 'lane:1', 'project:wrong')]]) {
    const f = fixture(activeWorkPreferences);
    try {
      f.api.observeCityActiveWork([lane('lane:1')], bindings);
      f.api.observeCityActiveWork([lane('lane:1', true)], bindings);
      await f.advance(10000);
      assert.deepEqual(f.samples, []);
    } finally { f.close(); }
  }

  const f = fixture(activeWorkPreferences);
  try {
    f.api.observeCityActiveWork([lane('lane:1', true), lane('lane:2')], assigned);
    await f.advance(10000);
    assert.deepEqual(f.samples, [], 'already active work is silent on first live load');

    const bothActive = activeSnapshot();
    f.api.observeCityActiveWork(bothActive, assigned);
    await f.advance(2000);
    assert.deepEqual(f.samples.map(({ channel, heroId, text }) => [channel, heroId, text]), [
      ['human', '08-patch', 'В работе.'],
    ]);

    f.api.observeCityActiveWork([lane('lane:1', true), lane('lane:2', true)], assigned);
    await f.advance(12000);
    f.api.observeCityActiveWork(bothActive, []);
    f.api.observeCityActiveWork(bothActive, assigned);
    await f.advance(12000);
    assert.equal(f.samples.length, 1, 'polls and remounted animation bindings do not replay an iteration');
  } finally { f.close(); }
});

test('active lane voices share the configured global cadence', async () => {
  const f = fixture({ ...activeWorkPreferences, ambience: 'focus', speechFrequency: 75 });
  try {
    f.api.observeCityActiveWork([lane('lane:1'), lane('lane:2')], assigned);
    f.api.observeCityActiveWork([lane('lane:1', true), lane('lane:2')], assigned);
    await f.advance(100);
    assert.deepEqual(f.samples.map(sample => sample.heroId), ['03-ada']);
    f.api.observeCityActiveWork(activeSnapshot(), assigned);

    const interval = f.api.citySpeechInterval(f.api.getCityPreferences());
    const nextAllowed = f.samples[0].at + interval;
    await f.advance(nextAllowed - f.now - 1);
    f.api.observeCityActiveWork(activeSnapshot(), assigned);
    assert.equal(f.samples.length, 1);
    await f.advance(1200);
    assert.equal(f.samples.length, 1, 'playback waits for fresh status instead of a timer');
    f.api.observeCityActiveWork(activeSnapshot(), assigned);
    await f.flush();
    assert.deepEqual(f.samples.map(sample => [sample.heroId, sample.text]), [
      ['03-ada', 'В работе.'],
      ['08-patch', 'В работе.'],
    ]);
    assert.ok(f.samples[1].at >= nextAllowed);
    assert.equal(f.overlap, false);
  } finally { f.close(); }
});

for (const interruption of ['stopped', 'unassigned', 'lost', 'muted', 'zero volume', 'hidden']) {
  test(`queued work cannot speak after the lane becomes ${interruption}`, async () => {
    const f = fixture(activeWorkPreferences);
    try {
      f.api.observeCityActiveWork([lane('lane:1'), lane('lane:2')], assigned);
      f.api.observeCityActiveWork([lane('lane:1', true), lane('lane:2')], assigned);
      await f.advance(100);
      assert.deepEqual(f.samples.map(sample => sample.heroId), ['03-ada']);
      f.api.observeCityActiveWork(activeSnapshot(), assigned);
      if (interruption === 'stopped') f.api.observeCityActiveWork([lane('lane:1', true), lane('lane:2')], assigned);
      if (interruption === 'unassigned') f.api.observeCityActiveWork(activeSnapshot(), [ada]);
      if (interruption === 'lost') f.api.observeCityActiveWork(null, []);
      if (interruption === 'muted') f.api.setCityPreferences({ speech: false });
      if (interruption === 'zero volume') f.api.setCityPreferences({ humanVolume: 0 });
      if (interruption === 'hidden') { f.document.hidden = true; f.event('visibilitychange'); }

      await f.advance(15000);
      if (interruption === 'stopped') f.api.observeCityActiveWork([lane('lane:1', true), lane('lane:2')], assigned);
      if (interruption === 'unassigned') f.api.observeCityActiveWork(activeSnapshot(), [ada]);
      if (interruption === 'hidden' || interruption === 'muted' || interruption === 'zero volume') {
        f.api.observeCityActiveWork(activeSnapshot(), assigned);
      }
      await f.flush();
      assert.deepEqual(f.samples.map(sample => sample.heroId), ['03-ada']);
      if (interruption === 'stopped' || interruption === 'unassigned') return;
      if (interruption === 'muted') f.api.setCityPreferences({ speech: true });
      if (interruption === 'zero volume') f.api.setCityPreferences({ humanVolume: 20 });
      if (interruption === 'hidden') { f.document.hidden = false; f.event('visibilitychange'); }
      f.api.observeCityActiveWork(activeSnapshot(), assigned);
      await f.advance(15000);
      assert.deepEqual(f.samples.map(sample => sample.heroId), ['03-ada'], 'restored state must not replay queued work');
    } finally { f.close(); }
  });
}

test('reconnection quietly establishes a baseline and still sees the next real start', async () => {
  const f = fixture(activeWorkPreferences);
  try {
    f.api.observeCityActiveWork([lane('lane:1')], [ada]);
    f.api.observeCityActiveWork(null, []);
    f.api.observeCityActiveWork([lane('lane:1', true)], [ada]);
    await f.advance(10000);
    assert.deepEqual(f.samples, []);
    f.api.observeCityActiveWork([lane('lane:1')], [ada]);
    f.api.observeCityActiveWork([lane('lane:1', true)], [ada]);
    await f.advance(2000);
    assert.deepEqual(f.samples.map(sample => [sample.heroId, sample.text]), [['03-ada', 'В работе.']]);
  } finally { f.close(); }
});
