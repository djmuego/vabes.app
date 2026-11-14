import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import ts from 'typescript';

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const catalog = JSON.parse(read('../src/assets/city-voice/catalog.json'));
const audit = JSON.parse(read('../src/assets/squora/audit-v02.json'));
const live = catalog.clips.filter(entry => entry.source === 'user-recording' && entry.live);
const compile = path => ts.transpileModule(read(path), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

function fixture() {
  const recordings = [];
  let ctx;
  const node = () => ({ connect() {}, disconnect() {} });
  const parameter = () => ({ value: 0, rampValue: 0, setValueAtTime(value) { this.value = value; },
    linearRampToValueAtTime(value) { if (value) this.rampValue = value; }, setTargetAtTime(value) { this.value = value; } });
  class AudioContext {
    state = 'running'; currentTime = 0; destination = {};
    constructor() { ctx = this; }
    async resume() { this.state = 'running'; }
    async decodeAudioData(bytes) { return { duration: 10, id: Buffer.from(bytes).toString('ascii') }; }
    createGain() { return { ...node(), gain: parameter() }; }
    createBufferSource() {
      return { ...node(), playbackRate: { value: 1 }, connect(bus) { this.bus = bus; }, stop() {},
        start(at, offset, duration) { recordings.push({ hero: this.buffer.id, at, offset, duration, rate: this.playbackRate.value, gain: this.bus.gain.rampValue }); } };
    }
  }
  const dialect = { exports: {} };
  const context = { module: dialect, exports: dialect.exports, AudioContext, document: { hidden: false },
    atob: value => Buffer.from(value, 'base64').toString('binary'),
    require(name) { if (name === './citySquoraWords.ts') return { CITY_SQUORA_WORDS: {} }; throw Error(name); } };
  vm.runInNewContext(compile('../src/live/cityDialect.ts'), context);
  const api = dialect.exports;
  const bank = { exports: {} };
  vm.runInNewContext(compile('../src/live/cityVoiceBank.ts').replaceAll('import.meta.glob', 'glob'), {
    module: bank, exports: bank.exports,
    glob(path) {
      if (path !== '../assets/squora/*.mp3') return {};
      return Object.fromEntries(Object.keys(audit.heroes).map(hero => [`../assets/squora/${hero}.mp3`, `data:audio/mpeg;base64,${Buffer.from(hero).toString('base64')}`]));
    },
    require(name) {
      if (name === './cityDialect') return api;
      if (name === '../assets/city-voice/catalog.json') return { default: catalog };
      throw Error(name);
    },
  });
  return { api, recordings, context, get ctx() { return ctx; } };
}

test('all 72 shipped cuts have valid measured profiles and unchanged original MP3 banks', () => {
  assert.equal(live.length, 72); assert.equal(Object.keys(audit.heroes).length, 9);
  for (const [hero, bank] of Object.entries(audit.heroes)) {
    const bytes = fs.readFileSync(new URL(`../src/assets/squora/${hero}.mp3`, import.meta.url));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), bank.sha256);
    const clips = live.filter(entry => entry.heroId === hero);
    assert.equal(clips.length, 8);
    for (const [index, clip] of clips.entries()) {
      const measured = bank.clips[index];
      assert.equal(clip.start, measured.start); assert.equal(clip.duration, measured.duration);
      assert.equal(clip.pitchRate, measured.pitchRate); assert.equal(clip.gain, measured.gain);
      assert.ok(clip.start + clip.duration <= bank.fileDuration + .025);
      assert.ok(clip.pitchRate >= 1.06 && clip.pitchRate <= 1.48);
      assert.ok(clip.gain > 1 && clip.gain <= 2.2);
      assert.ok(measured.afterProfile.peakDbFS <= -3.999);
      assert.ok(measured.quietPresetRmsDbFS >= -40 && measured.quietPresetRmsDbFS < -36);
    }
  }
});

test('actual bank registration rotates every cut of every hero with its own gain and pitch profile', async () => {
  const f = fixture();
  assert.equal(await f.api.armCityDialect(true, false), true);
  f.api.setCityDialectVolume(.24);
  for (const hero of Object.keys(audit.heroes)) {
    const clips = live.filter(entry => entry.heroId === hero);
    for (const [index, clip] of [...clips, clips[0]].entries()) {
      f.ctx.currentTime += 2;
      assert.equal(f.api.playCityRecordedDialect(hero, 1), 'spoken');
      const sample = f.recordings.at(-1);
      assert.equal(sample.hero, hero);
      assert.equal(sample.offset, clip.start); assert.equal(sample.duration, clip.duration);
      assert.ok(Math.abs(sample.gain - .57 * clip.gain) < 1e-9);
      assert.ok(Math.abs(sample.rate - Math.min(clip.pitchRate, Math.max(1, clip.duration/.18))) < 1e-9);
      if (index === clips.length) assert.equal(sample.offset, clips[0].start);
    }
  }
  assert.equal(f.recordings.length, 81);
  f.api.stopCityDialect();
});

test('scene variation is bounded, quiet gap remains exclusive, and mute stops new samples', async () => {
  const f = fixture(); await f.api.armCityDialect();
  assert.equal(f.api.playCityRecordedDialect('01-vabes', 100), 'spoken');
  const first = live.find(entry => entry.heroId === '01-vabes');
  assert.ok(Math.abs(f.recordings[0].rate - first.pitchRate * 1.06) < 1e-9);
  assert.equal(f.api.playCityRecordedDialect('03-ada'), 'busy');
  assert.equal(f.recordings.length, 1);
  f.ctx.currentTime = 2; f.api.setCityDialectVolume(0);
  assert.equal(f.api.playCityRecordedDialect('03-ada'), 'unavailable');
  f.api.setCityDialectVolume(.24);
  assert.equal(f.api.playCityRecordedDialect('03-ada', NaN), 'spoken');
  assert.ok(Number.isFinite(f.recordings.at(-1).rate));
  f.context.document.hidden = true;
  assert.equal(f.api.playCityRecordedDialect('07-pip'), 'unavailable');
  f.api.stopCityDialect();
});

test('audition files contain all nine named heroes in distinct ordered time ranges', () => {
  assert.deepEqual(audit.audition.heroes.map(hero => hero.name), ['Vabes', 'Bik', 'Ada', 'Ori', 'Evi', 'Sofa', 'Pip', 'Patch', 'Adam']);
  for (const [index, hero] of audit.audition.heroes.entries()) {
    assert.ok(hero.end > hero.start);
    if (index) assert.ok(hero.start >= audit.audition.heroes[index-1].end - .001);
    assert.notEqual(hero.clips[0], hero.clips[1]);
  }
  for (const name of ['audition-nine-heroes-v02.wav', 'audition-nine-heroes-quiet24-v02.wav']) {
    const wav = fs.readFileSync(new URL(`../src/assets/squora/${name}`, import.meta.url));
    assert.equal(wav.subarray(0, 4).toString(), 'RIFF');
    assert.ok(wav.length > 800000);
  }
});
