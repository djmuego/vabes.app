import type { CityCue } from './cityDialogue';
import { CITY_SQUORA_WORDS } from './citySquoraWords.ts';

type Vowel = 'a' | 'e' | 'i' | 'o' | 'u';
type Syllable = readonly [vowel: Vowel, tone: number, stretch?: number];
type DialectPhrase = Readonly<{ text: string; sounds: readonly Syllable[] }>;

const phrase = (text: string, ...sounds: Syllable[]): DialectPhrase => ({ text, sounds });
const PHRASES = {
  work: [
    phrase('Квэжа трумвек!', ['e',1.16], ['a',.95], ['u',1.2], ['e',.86,1.3]),
    phrase('Фрину-жо, шпрэлт!', ['i',1.08], ['u',.96], ['o',1.26], ['e',.83,1.3]),
    phrase('Жэмва, крундивэ!', ['e',.92], ['a',1.1], ['u',1.17], ['i',1.04], ['e',.84]),
    phrase('Тэври, клашум!', ['e',1.04], ['i',1.2], ['a',1.17], ['u',.88,1.25]),
    phrase('Зуван дрэмши.', ['u',.98], ['a',1.09], ['e',1.17], ['i',.9]),
    phrase('Гэврум, тальвэ.', ['e',1.14], ['u',.93], ['a',1.05], ['e',.88,1.28]),
    phrase('Кривэ? Шардук.', ['i',1.11], ['e',1.27], ['a',.98], ['u',.86]),
    phrase('Ломшу, дривэка!', ['o',1.06], ['u',.96], ['i',1.15], ['e',1.23], ['a',.86]),
    phrase('Вэкта хрумэ.', ['e',1.15], ['a',.98], ['u',1.04], ['e',.82,1.2]),
  ],
  break: [
    phrase('Флакви брюмбо?', ['a',1], ['i',1.19], ['u',.91], ['o',1.34,1.3]),
    phrase('Шврэло крэмба!', ['e',1.08], ['o',.95], ['e',1.21], ['a',.83,1.3]),
    phrase('Нэкшу, трумбала!', ['e',1.01], ['u',.92], ['u',1.23], ['a',1.09], ['a',.86]),
    phrase('Мурлэ, зэмчо?', ['u',.94], ['e',1.12], ['e',1.05], ['o',1.29,1.35]),
    phrase('Налви брушэ.', ['a',.98], ['i',1.14], ['u',1.01], ['e',.83,1.3]),
    phrase('Шлюмба! Таврух.', ['u',1.32], ['a',1.11], ['a',1.01], ['o',.85]),
    phrase('Рэвшу плимто?', ['e',1.05], ['u',.91], ['i',1.16], ['o',1.35,1.3]),
    phrase('Улми, трэклэ.', ['u',.92], ['i',1.16], ['e',1.12], ['e',.84,1.23]),
    phrase('Шаравэ, тулма!', ['a',1.02], ['a',1.12], ['e',1.27], ['u',1.08], ['a',.88]),
  ],
  peer: [
    phrase('Скедрик? Врумша!', ['e',1.2], ['i',1.34], ['u',1.13], ['a',.87,1.3]),
    phrase('Кравужи, фрэпло!', ['a',1.1], ['u',1.18], ['i',1.32], ['e',1.08], ['o',.9]),
    phrase('Жвэжа? Трилум!', ['e',1.03], ['a',1.27], ['i',1.14], ['u',.82,1.3]),
    phrase('Дрэко? Шувэлт!', ['e',1.16], ['o',1.3], ['u',1.08], ['e',.94,1.27]),
    phrase('Кламши, варвэ!', ['a',1.2], ['i',.96], ['a',1.3], ['e',.9]),
    phrase('Врулэ? Гэштак!', ['u',1.11], ['e',1.34], ['e',1.14], ['a',.85]),
    phrase('Триско, жуваль!', ['i',1.09], ['o',1.26], ['u',1.03], ['a',.9,1.24]),
    phrase('Прумжи! Тэльбо?', ['u',1.34], ['i',1.04], ['e',1.12], ['o',1.36]),
    phrase('Влашо, крэмвиж?', ['a',1.12], ['o',.94], ['e',1.18], ['i',1.37,1.24]),
  ],
  reply: [
    phrase('Брэк-тэ, швило.', ['e',1.17], ['e',.96], ['i',1.12], ['o',.8,1.2]),
    phrase('Шэква! Врюм-врюм.', ['e',1.2], ['a',1.11], ['u',.99], ['u',.86]),
    phrase('Трумвэ? Фрэба!', ['u',1.11], ['e',1.32], ['e',1.22], ['a',.96]),
    phrase('Чиврум, рэвша.', ['i',1.14], ['u',.96], ['e',1.06], ['a',.84,1.24]),
    phrase('Вэ. Клашум-тэ!', ['e',.98,.7], ['a',1.13], ['u',1.23], ['e',.89]),
    phrase('Шэлми? Друва.', ['e',1.12], ['i',1.3], ['u',1.03], ['a',.86]),
    phrase('Хрустэ, жилво.', ['u',1.15], ['e',.98], ['i',1.12], ['o',.82,1.25]),
    phrase('Кваль-тэ. Тэльбо!', ['a',.98], ['e',.88], ['e',1.14], ['o',1.25]),
    phrase('Дэжво, фалум.', ['e',1.08], ['o',1.15], ['a',.95], ['u',.79,1.28]),
  ],
  urgent: [
    phrase('Фрэква! Друштэв!', ['e',1.35], ['a',1.12], ['u',1.19], ['e',.88,1.45]),
    phrase('Крудивэ? Шрэктум!', ['u',1.02], ['i',1.18], ['e',1.28], ['e',1.13], ['u',.81]),
    phrase('Зрэч! Шраквун!', ['e',1.41,.8], ['a',1.28], ['u',.94,1.28]),
    phrase('Дрэвта! Клэвишун!', ['e',1.33], ['a',1.05], ['a',1.37], ['i',1.19], ['u',.87]),
    phrase('Тэш! Вранду-мэ!', ['e',1.43,.72], ['a',1.23], ['u',1.07], ['e',.94,1.24]),
    phrase('Плавэк! Зрумба!', ['a',1.15], ['e',1.35], ['u',1.21], ['a',.88]),
    phrase('Шивру! Лэктаво!', ['i',1.4], ['u',1.13], ['e',1.27], ['a',1.17], ['o',.88]),
    phrase('Трум! Крэвадэ!', ['u',1.39,.83], ['e',1.26], ['a',1.16], ['e',.86,1.2]),
  ],
  success: [
    phrase('Рулшэ, вкравик!', ['u',1.06], ['e',1.24], ['a',1.32], ['i',.91,1.3]),
    phrase('Фрумвэ-эй! Жэмби!', ['u',1.06], ['e',1.2], ['e',1.35], ['e',1.16], ['i',.96]),
    phrase('Рашви! Блэмто!', ['a',1.12], ['i',1.36], ['e',1.14], ['o',.96,1.35]),
    phrase('Фривэй, шкалда!', ['i',1.08], ['e',1.36], ['a',1.21], ['a',.96]),
    phrase('Зумба! Фрэвиро!', ['u',1.15], ['a',1.36], ['e',1.16], ['i',1.33], ['o',.92]),
    phrase('Клэмви! Жарум!', ['e',1.23], ['i',1.39], ['a',1.2], ['u',.94,1.32]),
    phrase('Вэндо, шлэбра!', ['e',1.11], ['o',1.26], ['e',1.37], ['a',.94]),
    phrase('Глумчи! Дравэй!', ['u',1.04], ['i',1.29], ['a',1.18], ['e',1.4,1.25]),
  ],
  idle: [
    phrase('Врумэ… шэкву.', ['u',.9,1.3], ['e',1.02], ['e',.9], ['u',.8,1.2]),
    phrase('Квамба, фроли.', ['a',.98], ['a',.91], ['o',1.01], ['i',.87,1.2]),
    phrase('Умши… калвэ.', ['u',.86,1.37], ['i',.94], ['a',.91], ['e',.78,1.32]),
    phrase('Мэжо, трумлэ.', ['e',.92], ['o',.86], ['u',.94], ['e',.77,1.38]),
    phrase('Шэвру… вилом.', ['e',.91], ['u',.85,1.3], ['i',.96], ['o',.77,1.32]),
    phrase('Клалэ, зумши.', ['a',.96], ['e',.84], ['u',.91], ['i',.8]),
    phrase('Брэву… млэндо.', ['e',.92], ['u',.82,1.33], ['e',.94], ['o',.76,1.4]),
    phrase('Плурэ, жамву.', ['u',.89], ['e',.85], ['a',.92], ['u',.76,1.35]),
  ],
} as const;

const TOWN_EXCHANGES: Record<string, readonly [lead: DialectPhrase, reply: DialectPhrase]> = {
  bananaToss: [
    phrase('Клапу! Звенджо-вэ!', ['a',1.16], ['u',1.26], ['e',1.17], ['o',1.03], ['e',.86,1.3]),
    phrase('Плук! Врэмба-жу.', ['u',1.36], ['e',1.07], ['a',.98], ['u',.84]),
  ],
  whipCrack: [
    phrase('Шрак! Таврэ-щю!', ['a',1.42,.72], ['a',.99], ['e',1.14], ['u',.82,1.2]),
    phrase('Вэшрум. Шивэ?', ['e',.96], ['u',.84], ['i',1.07], ['e',1.24,1.15]),
  ],
  shareGingerbread: [
    phrase('Привэк, грандоша?', ['i',1.06], ['e',1.17], ['a',1.06], ['o',.99], ['a',1.26]),
    phrase('Вандру. Шэвка-пру.', ['a',1.15], ['u',.91], ['e',1.11], ['a',.99], ['u',.84]),
  ],
  teamCheer: [
    phrase('Фрувэ! Джэмба-вэй!', ['u',1.14], ['e',1.31], ['e',1.06], ['a',1.23], ['e',1.32,1.3]),
    phrase('Джэмба-вэй! Кломви!', ['e',1.13], ['a',1.28], ['e',1.37], ['o',1.07], ['i',.98]),
  ],
  rivalryCall: [
    phrase('Дрэква, гринтэ? Зволь!', ['e',1.12], ['a',.98], ['i',1.19], ['e',1.26], ['o',.92,1.3]),
    phrase('Зволь! Мэктру ровэ.', ['o',1.19], ['e',1.08], ['u',1.22], ['o',1.01], ['e',.88]),
  ],
  waterPlant: [
    phrase('Залвэ, плушу.', ['a',1.02], ['e',1.15], ['u',.95], ['u',.87,1.3]),
    phrase('Плуш! Нэврум.', ['u',1.14], ['e',1.03], ['u',.89]),
  ],
  prunePlant: [
    phrase('Скрив-шнив! Тэлва.', ['i',1.23,.74], ['i',1.16,.74], ['e',1.02], ['a',.87,1.25]),
    phrase('Тэлва. Дрэвиш?', ['e',1.04], ['a',.9], ['e',1.08], ['i',1.29]),
  ],
  fertilizePlant: [
    phrase('Крумбэл, вэрдоша!', ['u',1.03], ['e',.91], ['e',1.1], ['o',1.17], ['a',.87]),
    phrase('Вэрдоша… глэмви!', ['e',.92], ['o',1.01], ['a',1.13], ['e',1.12], ['i',1.24]),
  ],
};

type WordGroup = keyof typeof CITY_SQUORA_WORDS;
const SCENE_WORDS: Readonly<Partial<Record<string, string>>> = {
  calibrateGate: 'Тик-ви.',
  releaseLever: 'Ву-па!',
  patchPanel: 'Клик-та.',
  probeFoundation: 'Тум-ту?',
  dance: 'Лю-лю!',
  shareGingerbread: 'Ням-ву?',
  bananaToss: 'Плюп!',
  fistbump: 'Чик!',
  highfive: 'Чик!',
  teamCheer: 'Ва-ви!',
};
const VOWELS: Readonly<Partial<Record<string,Vowel>>> = {'а':'a','э':'e','е':'e','и':'i','о':'o','у':'u','ю':'u','я':'a','ы':'i','ё':'o','й':'i'};
const lexicalGroup = (cue: Pick<CityCue,'kind'|'reply'|'action'>): WordGroup => {
  const action = cue.action ?? '';
  if (cue.kind === 'alert' || cue.kind === 'decision') return 'warning';
  if (cue.kind === 'complete' || cue.kind === 'progress' || cue.kind === 'handoff' || cue.kind === 'deployed' || cue.kind === 'fixed') return 'ready';
  if (/blueprint|library|knowledge/i.test(action)) return 'knowledge';
  if (/gravel|excavat|hammer|drill|saw|weld|brick|seal|crane|mix|pour|roll/i.test(action)) return 'build';
  if (/code|test|debug|wiring/i.test(action)) return 'code';
  if (/banana|snow|spar|dance|prank|whip|tape/i.test(action)) return 'prank';
  if (/kiosk|delivery|cart/i.test(action)) return 'commerce';
  if (/water|nap|coffee|lunch|toast/i.test(action)) return 'rest';
  return cue.kind === 'work' ? 'cycle' : 'peer';
};

export function pickCityDialect(cue: Pick<CityCue,'kind'|'reply'|'action'> & {heroId?:string}, ordinal: number): DialectPhrase {
  const action = cue.action ?? '';
  if (cue.heroId) {
    const speaker = Math.max(1,parseInt(cue.heroId,10)||1);
    const first = CITY_SQUORA_WORDS[lexicalGroup(cue)][(ordinal + speaker*3) % 10][0];
    const answer = cue.reply ? CITY_SQUORA_WORDS.ready[(ordinal + speaker) % 10][0] : '';
    const text = (!cue.reply && (cue.kind === 'work' || cue.kind === 'peer') ? SCENE_WORDS[action] : undefined)
      ?? (cue.kind === 'complete' ? 'Ва-ви!' : answer ? answer + ', ' + first + '.' : first + '!');
    const vowels = [...(answer+first)].flatMap(char=>VOWELS[char] ? [VOWELS[char]] : []);
    const sounds = vowels.map((vowel,i):Syllable => [vowel, .88 + ((speaker*2+i*3+ordinal)%8)*.053, i===vowels.length-1?1.17:.9]);
    return phrase(text,sounds.length ? sounds[0] : ['e',1],...sounds.slice(1));
  }
  if (Object.prototype.hasOwnProperty.call(TOWN_EXCHANGES, action)) return TOWN_EXCHANGES[action][cue.reply ? 1 : 0];
  const key = cue.reply ? 'reply'
    : cue.kind === 'alert' || cue.kind === 'decision' ? 'urgent'
    : cue.kind === 'complete' || cue.kind === 'progress' || cue.kind === 'handoff' ? 'success'
    : /waterBreak|canteenToast|kioskSnack|kioskJam|tableBlueprint|lunchThief|portableQueue|helmetMixup|tapeTangle|coinFumble|soapSurprise|bottleFlip|chessBreak|heatBreak|benchNap/.test(action) ? 'break'
    : cue.kind === 'idle' ? 'idle' : cue.kind === 'peer' ? 'peer' : 'work';
  const variants = PHRASES[key];
  return variants[Math.max(0, Math.floor(Number.isFinite(ordinal) ? ordinal : 0)) % variants.length];
}

type Clip = readonly [start: number, duration: number, pitchRate?: number, gain?: number];
export type CityVoiceAsset = { url: string; clips: readonly Clip[] };

const CHIRPS = [
  [[680, 890, 790, .074], [835, 1100, 940, .084]],
  [[970, 1240, 740, .132]],
  [[1120, 920, 1270, .066], [1080, 1350, 930, .087]],
] as const;

export const CITY_VOICE_GAP_MS = 340;
const SOUND_GAP = CITY_VOICE_GAP_MS / 1000;
type SoundChannel = 'fictional' | 'human' | 'scene';
type PlaybackResult = 'spoken' | 'unavailable' | 'busy';

let voiceAssets: ReadonlyMap<string, CityVoiceAsset> = new Map();
let decodedVoices: Promise<void> | undefined;
let humanAssets: ReadonlyMap<string, CityHumanVoiceAsset> = new Map();
let decodedHuman: Promise<void> | undefined;
const humanClips = new Map<string, {buffer:AudioBuffer; offset:number; duration:number}>();
export type CityHumanVoiceAsset = {heroId:string; url:string; clips:readonly (readonly [string,number,number])[]};
const voiceBuffers = new Map<string, { buffer: AudioBuffer; clips: readonly Clip[] }>();
const voiceCursor = new Map<string, number>();
let audio: AudioContext | null = null;
const audioOutputs = new Map<SoundChannel,GainNode>();
const audioLevels: Record<SoundChannel,number> = {fictional:.30,human:.30,scene:.35};
let activeBus: GainNode | null = null;
let activeChannel: SoundChannel | null = null;
let activeRecording: AudioBufferSourceNode | null = null;
let occupiedUntil = 0;
let quietUntil = 0;

export function registerCityDialectVoices(assets: ReadonlyMap<string, CityVoiceAsset>) {
  voiceAssets = assets;
}

export function registerCityHumanVoices(assets: ReadonlyMap<string, CityHumanVoiceAsset>) {
  humanAssets = assets;
}

async function decodeInlineVoice(ctx: AudioContext, url: string) {
  const base64 = /^data:audio\/[^,]+;base64,(.+)$/.exec(url)?.[1];
  if (!base64) return null;
  const bytes = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
  return ctx.decodeAudioData(bytes.buffer);
}

function loadHumanVoices(ctx: AudioContext): Promise<void> {
  return decodedHuman ??= Promise.all([...humanAssets.values()].map(async ({heroId, url, clips}) => {
    try {
      const buffer = await decodeInlineVoice(ctx,url);
      if (!buffer) return;
      for (const [text,offset,duration] of clips) {
        if (offset + duration <= buffer.duration + .025) humanClips.set(humanClipKey(heroId,text),{buffer,offset,duration});
      }
    } catch { /* Captions remain available when a recording cannot be decoded. */ }
  })).then(() => undefined);
}

export const hasCityHumanRecordings = () => humanAssets.size > 0;

function loadVoices(ctx: AudioContext): Promise<void> {
  if (!decodedVoices) {
    decodedVoices = Promise.all([...voiceAssets].map(async ([id, {url, clips}]) => {
      try {
        const buffer = await decodeInlineVoice(ctx,url);
        if (!buffer) return;
        const playable = clips.filter(([start, duration]) => start + duration <= buffer.duration + .025);
        const short = playable.filter(([,duration]) => duration <= 1.15);
        if (short.length) voiceBuffers.set(id,{buffer,clips:short});
      } catch {
        // Keep the visual caption if the recording cannot be decoded.
      }
    })).then(() => undefined);
  }
  return decodedVoices;
}

export const hasCityDialectAudio = () => typeof AudioContext === 'function';

export async function armCityDialect(preloadRecordings = true, preloadHuman = false): Promise<boolean> {
  if (!hasCityDialectAudio()) return false;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') await audio.resume();
    if (audio.state !== 'running') return false;
    await Promise.all([preloadRecordings && loadVoices(audio), preloadHuman && loadHumanVoices(audio)]);
    return audio.state === 'running';
  } catch {
    return false;
  }
}

export function setCitySoundVolume(channel: SoundChannel, level: number) {
  if (audioLevels[channel] === level) return;
  audioLevels[channel] = level;
  const output = audioOutputs.get(channel);
  if (output && audio) output.gain.setTargetAtTime(level,audio.currentTime,.025);
  if (level === 0) stopCityDialect(channel);
}

export function setCityDialectVolume(level: number) {
  setCitySoundVolume('fictional',level);
}

export function isCityDialectBusy() {
  return !!audio && audio.state === 'running' && audio.currentTime < quietUntil;
}

export function cityAudioWaitMs() {
  return audio ? Math.max(0,(quietUntil - audio.currentTime)*1000) : 0;
}

export function stopCityDialect(channel?: SoundChannel) {
  if (channel && activeChannel !== channel) return;
  if (audio && activeBus && audio.currentTime < occupiedUntil) quietUntil = audio.currentTime + SOUND_GAP;
  releaseCitySound();
}

function releaseCitySound() {
  if (activeRecording) {
    const source = activeRecording;
    activeRecording = null;
    source.onended = null;
    source.disconnect();
    source.stop();
  }
  activeBus?.disconnect();
  activeBus = null;
  activeChannel = null;
  occupiedUntil = 0;
}

function markCitySoundEnd(end: number) {
  occupiedUntil = end;
  quietUntil = end + SOUND_GAP;
}

function beginCitySound(channel: SoundChannel = 'fictional'): { ctx: AudioContext; bus: GainNode } | 'unavailable' | 'busy' {
  if (!audio || audio.state !== 'running' || document.hidden || audioLevels[channel] === 0) return 'unavailable';
  if (isCityDialectBusy()) return 'busy';
  const ctx = audio;
  if (activeBus) releaseCitySound();

  let output = audioOutputs.get(channel);
  if (!output) {
    output = ctx.createGain();
    output.gain.value = audioLevels[channel];
    output.connect(ctx.destination);
    audioOutputs.set(channel,output);
  }
  const bus = ctx.createGain();
  bus.gain.value = .9;
  bus.connect(output);
  activeBus = bus;
  activeChannel = channel;
  return {ctx, bus};
}

function playBuffer(ctx: AudioContext, bus: GainNode, buffer: AudioBuffer, offset: number, duration: number, level: number, rate = 1) {
  const start = ctx.currentTime + .025;
  const length = Math.min(duration, buffer.duration - offset);
  const end = start + length / rate;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  if (rate !== 1) source.playbackRate.value = rate;
  source.connect(bus);
  bus.gain.setValueAtTime(0, start);
  bus.gain.linearRampToValueAtTime(level, start + .008);
  bus.gain.setValueAtTime(level, end - .018);
  bus.gain.linearRampToValueAtTime(0, end);
  source.onended = () => {
    source.disconnect();
    if (activeRecording !== source) return;
    activeRecording = null;
    releaseCitySound();
  };
  source.start(start, offset, length);
  activeRecording = source;
  markCitySoundEnd(end);
}

function humanClipKey(heroId: string, text: string) {
  return heroId + ':' + text.replace(/\s+/g,' ').trim();
}

export function previewCityHumanText(heroId: string, preferred?: string) {
  if (preferred && humanClips.has(humanClipKey(heroId,preferred))) return preferred;
  for (const asset of humanAssets.values()) {
    if (asset.heroId !== heroId) continue;
    const clip = asset.clips.find(([text]) => humanClips.has(humanClipKey(heroId,text)));
    if (clip) return clip[0];
  }
  return undefined;
}

export function playCityHumanClip(heroId: string, text: string): PlaybackResult {
  const clip = humanClips.get(humanClipKey(heroId,text));
  if (!clip) return 'unavailable';
  const sound = beginCitySound('human');
  if (typeof sound === 'string') return sound;
  playBuffer(sound.ctx,sound.bus,clip.buffer,clip.offset,clip.duration,.64);
  return 'spoken';
}

export function playCityRecordedDialect(heroId: string, rate = 1): PlaybackResult {
  const bank = voiceBuffers.get(heroId);
  if (!bank) return 'unavailable';
  const sound = beginCitySound();
  if (typeof sound === 'string') return sound;

  const index = voiceCursor.get(heroId) ?? 0;
  const [offset,duration,pitchRate = 1,gain = 1] = bank.clips[index];
  // Per-cut profiles lift low recordings without making existing squeaks shrill or loud.
  const voiceRate = Number.isFinite(pitchRate) ? Math.max(1,Math.min(1.48,pitchRate)) : 1;
  const sceneRate = Number.isFinite(rate) ? Math.max(1,Math.min(1.06,rate)) : 1;
  const playbackRate = Math.min(voiceRate * sceneRate, Math.max(1,duration/.18));
  const clipGain = Number.isFinite(gain) ? Math.max(.1,Math.min(2.2,gain)) : 1;
  playBuffer(sound.ctx,sound.bus,bank.buffer,offset,duration,.57*clipGain,playbackRate);
  voiceCursor.set(heroId,(index+1)%bank.clips.length);
  return 'spoken';
}

const SCENE_NOTES = {
  dance: [[523,.00,.13],[659,.17,.12],[784,.34,.16],[659,.54,.11],[587,.71,.12],[784,.88,.12],[880,1.05,.13],[784,1.23,.23]],
  cheer: [[587,.00,.12],[740,.14,.13],[880,.30,.23]],
  toss: [[470,.00,.08],[660,.09,.09]],
  snack: [[640,.00,.09],[790,.10,.14]],
  work: [[262,.00,.07],[393,.10,.09]],
  wheels: [[475,.00,.09],[640,.13,.10]],
  water: [[740,.00,.06],[580,.11,.10]],
  shuffle: [[490,.00,.075],[570,.11,.10]],
  hammer: [[295,.00,.057],[250,.19,.057],[280,.35,.053]],
  saw: [[645,.00,.13],[505,.16,.13],[645,.33,.13]],
  drill: [[735,.00,.08],[818,.09,.08],[755,.18,.14]],
  welding: [[1120,.00,.045],[870,.064,.046],[1060,.15,.05]],
  brick: [[340,.00,.09],[390,.16,.09]],
  cable: [[560,.00,.045],[920,.09,.10]],
  tile: [[800,.00,.12],[670,.14,.09]],
  paint: [[460,.00,.105],[540,.14,.10]],
  assembly: [[392,.00,.085],[468,.15,.095],[522,.30,.11]],
  excavator: [[235,.00,.14],[285,.16,.16],[230,.35,.10]],
  concrete: [[280,.00,.11],[340,.13,.14],[290,.31,.12]],
  roller: [[220,.00,.17],[277,.19,.17]],
} as const;
export type CitySceneSound = keyof typeof SCENE_NOTES;
const TOOL_TEXTURE: Partial<Record<CitySceneSound,readonly [frequency:number, level:number, duration:number]>> = {
  hammer:[580,.13,.07], saw:[1600,.12,.48], drill:[2650,.10,.30], welding:[3200,.08,.21],
  brick:[830,.10,.15], cable:[2300,.07,.09], tile:[1820,.10,.20], paint:[1150,.09,.26],
  assembly:[780,.085,.16], excavator:[380,.12,.42], concrete:[525,.13,.40], roller:[270,.11,.35],
};

function addToolTexture(ctx: AudioContext, bus: GainNode, start: number, texture: readonly [number,number,number]) {
  const [frequency,level,duration] = texture;
  const buffer = ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  let random = 83;
  for (let i=0;i<samples.length;i++) {
    random = (Math.imul(random,1664525)+1013904223)>>>0;
    samples[i] = random / 0x80000000 - 1;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = frequency;
  band.Q.value = .85;
  const envelope = ctx.createGain();
  envelope.gain.setValueAtTime(.0001,start);
  envelope.gain.linearRampToValueAtTime(level,start+.013);
  envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
  noise.connect(band);
  band.connect(envelope);
  envelope.connect(bus);
  noise.onended = () => { noise.disconnect();band.disconnect();envelope.disconnect(); };
  noise.start(start);
}

export function playCitySceneSound(scene: CitySceneSound): PlaybackResult {
  const sound = beginCitySound('scene');
  if (typeof sound === 'string') return sound;
  const {ctx,bus} = sound;
  const notes = SCENE_NOTES[scene];
  const start = ctx.currentTime + .025;
  const texture = TOOL_TEXTURE[scene];
  if (texture) addToolTexture(ctx,bus,start,texture);
  let remaining = notes.length;
  for (const [hz,offset,duration] of notes) {
    const tone = ctx.createOscillator();
    const envelope = ctx.createGain();
    const at = start + offset;
    const end = at + duration;
    tone.type = ['saw','drill','welding','tile','excavator','concrete','roller'].includes(scene) ? 'triangle' : 'sine';
    tone.frequency.setValueAtTime(hz,at);
    if (tone.type === 'triangle') tone.frequency.linearRampToValueAtTime(hz*.86,end);
    envelope.gain.setValueAtTime(.0001,at);
    envelope.gain.linearRampToValueAtTime(scene === 'dance' ? .047 : .031,at+.012);
    envelope.gain.exponentialRampToValueAtTime(.0001,end);
    tone.connect(envelope);
    envelope.connect(bus);
    tone.onended = () => {
      tone.disconnect();
      envelope.disconnect();
      if (--remaining === 0 && activeBus === bus) releaseCitySound();
    };
    tone.start(at);
    tone.stop(end);
  }
  const [,offset,duration] = notes[notes.length - 1];
  markCitySoundEnd(start + offset + duration);
  return 'spoken';
}

export function playCityChirp(variant: number, pitch = 1): PlaybackResult {
  const sound = beginCitySound();
  if (typeof sound === 'string') return sound;
  const {ctx, bus} = sound;
  const contour = CHIRPS[variant % CHIRPS.length];
  const oscillator = ctx.createOscillator();
  const envelope = ctx.createGain();
  const start = ctx.currentTime + .025;
  const lift = (pitch + 1) * .5;
  let at = start;
  oscillator.type = 'sine';
  oscillator.connect(envelope);
  envelope.connect(bus);

  for (const [from, peak, to, duration] of contour) {
    const end = at + duration;
    oscillator.frequency.setValueAtTime(from * lift, at);
    oscillator.frequency.linearRampToValueAtTime(peak * lift, at + duration * .37);
    oscillator.frequency.exponentialRampToValueAtTime(to * lift, end);
    envelope.gain.setValueAtTime(.0001, at);
    envelope.gain.linearRampToValueAtTime(.14, at + .018);
    envelope.gain.exponentialRampToValueAtTime(.0001, end);
    at = end + .036;
  }

  oscillator.onended = () => {
    oscillator.disconnect();
    envelope.disconnect();
    if (activeBus === bus) releaseCitySound();
  };
  oscillator.start(start);
  oscillator.stop(at - .031);
  markCitySoundEnd(at - .031);
  return 'spoken';
}
