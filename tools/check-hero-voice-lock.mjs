import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import voiceLock from './lib/hero-voice-lock.cjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { readVoiceCast, assertVoiceBinding, getHeroVoice } = voiceLock;
const cast = readVoiceCast(root);
const read = file => JSON.parse(readFileSync(resolve(root, file), 'utf8'));
const greetings = read('brand/agents/voice-greetings-v01/manifest.json');
const direction = read('brand/agents/voice-greetings-v01/voice-direction.json');
const city = read('brand/agents/city-cartoon-voice-v02/manifest.json');
const runtime = read('hub/source/src/assets/city-voice/cartoon-v02/manifest.json');

function expect(condition, message) { if (!condition) throw new Error(message); }
function checkRows(rows, expected, key, name) {
  expect(Array.isArray(rows) && rows.length === expected, `${name}: incomplete bank`);
  const keys = new Set();
  for (const row of rows) {
    const id = key(row);
    expect(!keys.has(id), `${name}: duplicate clip identity`);
    keys.add(id);
  }
}

checkRows(greetings.clips, 18, clip => `${clip.heroId}.${clip.language}`, 'Greetings');
for (const clip of greetings.clips) {
  const hero = assertVoiceBinding(cast, { ...clip, modelId: clip.model });
  const profile = hero.profiles?.greeting;
  expect(profile && clip.pitchSemitones === profile.pitchSemitones && clip.tempo === profile.tempo, `Greeting processing drift for ${hero.heroId}`);
  expect(clip.language === 'ru' || clip.language === 'en', `Unexpected greeting language for ${hero.heroId}`);
}

checkRows(direction.heroes, 9, hero => hero.id, 'Greeting direction');
for (const entry of direction.heroes) {
  const hero = assertVoiceBinding(cast, {heroId: entry.id, voiceId: entry.voice, provider: direction.provider, modelId: direction.model});
  const profile = hero.profiles.greeting;
  expect(entry.pitch === profile.pitchSemitones && entry.tempo === profile.tempo && entry.cue === profile.cue && entry.reaction === profile.reaction, `Greeting direction drift for ${hero.heroId}`);
}

const lines = new Set(['start', 'investigate', 'answer_needed', 'working']);
checkRows(city.clips, 36, clip => `${clip.heroId}.${clip.lineId}`, 'City source');
for (const clip of city.clips) {
  const hero = assertVoiceBinding(cast, clip);
  expect(lines.has(clip.lineId), `Unexpected city phrase for ${hero.heroId}`);
  const profile = hero.profiles?.city;
  expect(profile && clip.pitchSemitones === profile.pitchSemitones && isDeepStrictEqual(clip.voiceSettings, profile.voiceSettings), `City processing drift for ${hero.heroId}`);
  expect(city.postprocessing.tempo === profile.tempo, `City tempo drift for ${hero.heroId}`);
}

expect(runtime && typeof runtime === 'object' && Object.keys(runtime).length === 36, 'Runtime bank incomplete');
for (const [file, clip] of Object.entries(runtime)) {
  assertVoiceBinding(cast, { ...clip, modelId: clip.model });
  const source = city.clips.find(entry => `${entry.heroId}.${entry.lineId}.mp3` === file);
  expect(source && source.heroId === clip.heroId && source.voiceId === clip.voiceId && source.sha256 === clip.sha256, `Runtime voice/source mismatch: ${file}`);
}

checkRows(city.heroes, 9, hero => hero.heroId, 'City direction');
for (const hero of city.heroes ?? []) {
  const locked = getHeroVoice(cast, hero.heroId);
  expect(hero.voiceId === locked.voiceId, `City direction voice drift for ${hero.heroId}`);
}

console.log(JSON.stringify({ok:true,heroes:cast.heroes.length,greetingClips:18,cityClips:36,runtimeClips:36,provider:cast.provider,modelId:cast.modelId}));
