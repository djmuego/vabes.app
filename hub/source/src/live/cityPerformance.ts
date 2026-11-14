import { CITY_SYSTEM_NARRATOR } from './cityVoiceBank';
import type { LaneView } from '../adapter/types';
import { CITY_STYLES, cityHero, localCityRoleLine, pickCityLine, type CityCue, type CityStyle } from './cityDialogue';

import {
  armCityDialect, hasCityDialectAudio, isCityDialectBusy, pickCityDialect, playCityChirp,
  cityAudioWaitMs, hasCityHumanRecordings, playCityRecordedDialect, playCityHumanClip, playCitySceneSound, previewCityHumanText,
  setCityDialectVolume, setCitySoundVolume, stopCityDialect, type CitySceneSound,
} from './cityDialect';

export type { CityCue, CityCueKind, CityStyle } from './cityDialogue';
export { hasCityDialectAudio, hasCityHumanRecordings };

export const CITY_CREWS = {
  all: 'Все герои',
  main: 'Основная команда',
  reserve: 'Семья Adam, Pip и Patch',
} as const;
export type CityCrew = keyof typeof CITY_CREWS;

export const CITY_AMBIENCES = { focus: 'Тихий фон', lively: 'Больше сцен' } as const;
export type CityAmbience = keyof typeof CITY_AMBIENCES;
const RHYTHM = {
  focus: { thought: 8_000, hero: 20_000, sound: 16_000 },
  lively: { thought: 5_000, hero: 14_000, sound: 10_000 },
} as const;

export interface CityPreferencesState {
  style: CityStyle;
  ambience: CityAmbience;
  speechFrequency: number;
  thoughts: boolean;
  workOnly: boolean;
  speech: boolean;
  sceneSounds: boolean;
  humanVolume: number;
  sceneVolume: number;
  fictional: boolean;
  fictionalVolume: number;
  crew: CityCrew;
}

export interface CityThoughtLine {
  text: string;
  hero: string;
  project: string;
  kind: CityCue['kind'];
  tip: boolean;
  dialect?: string;
  actionLabel?: string;
}

type PreferenceListener = () => void;
type ThoughtListener = (line: CityThoughtLine | null) => void;
type ActiveThought = { heroId: string; line: CityThoughtLine; timer: number };
type WaitingThought = { cue: CityCue; key: string; priority: number; expires: number };
type ConversationCue = CityCue & { leadDialect?: boolean };
type ConversationPreview = {
  finish: (result: SpeechResult | 'canceled') => void;
  deadline: number;
  timer?: number;
  wake?: () => void;
  playing: boolean;
};
const STORAGE_KEY = 'vabes.hub.city-performance.v1';
const DEFAULTS: CityPreferencesState = Object.freeze({ style: 'playful', ambience: 'focus', speechFrequency: 50, thoughts: true, workOnly: false, speech: true, sceneSounds: true, humanVolume: 20, sceneVolume: 20, fictional: false, fictionalVolume: 20, crew: 'all' });
const styles = Object.keys(CITY_STYLES);
const crews = Object.keys(CITY_CREWS);
const preferenceListeners = new Set<PreferenceListener>();
const thoughtListeners = new Map<string, Set<ThoughtListener>>();
let activeThought: ActiveThought | null = null;
let waitingThoughts: WaitingThought[] = [];
let waitingThoughtTimer: number | undefined;
let conversationPreview: ConversationPreview | null = null;
const heroLastCue = new Map<string, number>();

let currentPreferences: CityPreferencesState | undefined;
let ordinal = 0;
let lastAmbient = -Infinity;
let lastMapSpeech = -Infinity;
let lastSceneSound = -Infinity;
const recentEvents = new Map<string, number>();

const ACTIVE_WORK_LINE = 'В работе.';
type WorkLane = Pick<LaneView, 'id' | 'parentId' | 'inIteration'>;
type WorkBinding = { heroId: string; laneId: string; projectId: string };
type WorkState = { projectId: string; state: 'idle' | 'pending' | 'seen' };
let workSnapshot: readonly WorkLane[] | null = null;
let workStates = new Map<string, WorkState>();

function normalizeFictionalVolume(value: unknown, fallback = DEFAULTS.fictionalVolume): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : fallback;
}

function readPreferences(): CityPreferencesState {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!saved) return DEFAULTS;
    return {
      style: styles.includes(saved?.style) ? saved.style : DEFAULTS.style,
      ambience: saved.ambience === 'lively' ? 'lively' : DEFAULTS.ambience,
      speechFrequency: normalizeFictionalVolume(saved.speechFrequency,DEFAULTS.speechFrequency),
      thoughts: typeof saved?.thoughts === 'boolean' ? saved.thoughts : DEFAULTS.thoughts,
      workOnly: saved.workOnly === true,
      speech: saved.speech === true,
      sceneSounds: typeof saved.sceneSounds === 'boolean' ? saved.sceneSounds : saved.speech === true || saved.fictional === true,
      humanVolume: normalizeFictionalVolume(saved.humanVolume,DEFAULTS.humanVolume),
      sceneVolume: normalizeFictionalVolume(saved.sceneVolume,DEFAULTS.sceneVolume),
      fictional: saved.fictional === true,
      fictionalVolume: normalizeFictionalVolume(saved?.fictionalVolume),
      crew: crews.includes(saved?.crew) ? saved.crew : DEFAULTS.crew,
    };
  } catch {
    return DEFAULTS;
  }
}

export function getCityPreferences(): CityPreferencesState {
  return currentPreferences ??= readPreferences();
}

function speechIntervalScale(frequency: number): number {
  const value = normalizeFictionalVolume(frequency, DEFAULTS.speechFrequency);
  return value <= 50 ? 3 - value / 25 : 1 - (value - 50) * .016;
}

export function citySpeechInterval(prefs: Pick<CityPreferencesState, 'ambience' | 'speechFrequency'>): number {
  return Math.max(2_000, Math.round(RHYTHM[prefs.ambience].sound * speechIntervalScale(prefs.speechFrequency) / 1000) * 1000);
}

function publishThought(heroId: string, line: CityThoughtLine | null) {
  for (const listener of thoughtListeners.get(heroId) ?? []) listener(line);
}

function clearThought() {
  if (!activeThought) return;
  const { heroId, timer } = activeThought;
  activeThought = null;
  window.clearTimeout(timer);
  publishThought(heroId, null);
}

function clearWaitingThoughts() {
  waitingThoughts = [];
  window.clearTimeout(waitingThoughtTimer);
  waitingThoughtTimer = undefined;
}

function prioritySpeechWait(now: number): number {
  const prefs = getCityPreferences();
  const voiceEnabled = prefs.speech && prefs.humanVolume > 0 || prefs.fictional && prefs.fictionalVolume > 0 && prefs.style !== 'professional';
  return Math.max(isCityDialectBusy() ? cityAudioWaitMs() + 35 : 0,
    voiceEnabled ? citySpeechInterval(prefs) - (now - lastMapSpeech) : 0);
}

function wakeWaitingThoughts(delay: number) {
  if (waitingThoughtTimer !== undefined) return;
  waitingThoughtTimer = window.setTimeout(() => {
    waitingThoughtTimer = undefined;
    showNextThought();
  }, Math.max(35, Math.min(1_000, delay)));
}

function showNextThought() {
  window.clearTimeout(waitingThoughtTimer);
  waitingThoughtTimer = undefined;
  if (activeThought || conversationPreview || document.hidden) return;
  const now = performance.now();
  while (waitingThoughts.length) {
    const next = waitingThoughts[0];
    if (next.expires <= now || !thoughtListeners.has(next.cue.heroId)) { waitingThoughts.shift(); continue; }
    const wait = next.priority ? prioritySpeechWait(now) : 0;
    if (wait > 0) { wakeWaitingThoughts(Math.min(wait, next.expires - now)); return; }
    waitingThoughts.shift();
    if (emitCityCue(next.cue)) {
      // With bubbles disabled there is no activeThought timer to advance the queue.
      if (!activeThought && waitingThoughts.length) wakeWaitingThoughts(prioritySpeechWait(performance.now()));
      return;
    }
  }
}

function finishCityTurn(reply?: ConversationCue) {
  const prefs = getCityPreferences();
  // Both recorded languages share the same channel and its trailing quiet gap.
  if (activeThought && isCityDialectBusy()) {
    activeThought.timer = window.setTimeout(() => finishCityTurn(reply), Math.ceil(cityAudioWaitMs()) + 35);
    return;
  }
  clearThought();
  if (reply && (prefs.thoughts || reply.leadAudible)) emitCityCue(reply);
  showNextThought();
}

export function dismissCityHeroCues(heroId: string) {
  waitingThoughts = waitingThoughts.filter(item => item.cue.heroId !== heroId && (!item.cue.reply || item.cue.partnerId !== heroId));
  if (activeThought?.heroId === heroId) {
    clearThought();
  }
  queueMicrotask(showNextThought);
}

function applyPreferences(next: CityPreferencesState) {
  const current = getCityPreferences();
  const sameMode = next.style === current.style && next.ambience === current.ambience && next.speech === current.speech && next.fictional === current.fictional
    && next.thoughts === current.thoughts && next.crew === current.crew && next.workOnly === current.workOnly;
  if (sameMode && next.speechFrequency === current.speechFrequency && next.fictionalVolume === current.fictionalVolume && next.sceneSounds === current.sceneSounds && next.humanVolume === current.humanVolume && next.sceneVolume === current.sceneVolume) return;
  currentPreferences = next;
  if (next.fictionalVolume !== current.fictionalVolume) setCityDialectVolume(next.fictionalVolume / 100);
  if (next.humanVolume !== current.humanVolume) setCitySoundVolume('human',next.humanVolume / 100);
  if (next.sceneVolume !== current.sceneVolume) setCitySoundVolume('scene',next.sceneVolume / 100);
  if (!next.speech || next.humanVolume === 0) {
    for (const work of workStates.values()) if (work.state === 'pending') work.state = 'seen';
    stopCityDialect('human');
  }
  if (!next.sceneSounds || next.style === 'professional') stopCityDialect('scene');
  if (!next.fictional || next.fictionalVolume === 0) {
    stopCityConversationPreview();
    stopCityDialect('fictional');
  }
  if (next.thoughts !== current.thoughts || next.style !== current.style || next.crew !== current.crew || next.workOnly !== current.workOnly) {
    clearWaitingThoughts();
    clearThought();
  }
  for (const listener of preferenceListeners) listener();
  if (waitingThoughts.length) queueMicrotask(showNextThought);
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === STORAGE_KEY || event.key === null) applyPreferences(readPreferences());
  });
  const stopVoices = () => { observeCityActiveWork(null, []); stopCityConversationPreview(); clearWaitingThoughts(); clearThought(); stopCityDialect(); };
  window.addEventListener('pagehide', stopVoices);
  window.addEventListener('pointerdown', unlockCityDialect, { passive: true });
  window.addEventListener('keydown', unlockCityDialect, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopVoices();
  });
}

export function setCityPreferences(update: Partial<CityPreferencesState>) {
  const current = getCityPreferences();
  const next: CityPreferencesState = {
    style: update.style && styles.includes(update.style) ? update.style : current.style,
    ambience: update.ambience === 'focus' || update.ambience === 'lively' ? update.ambience : current.ambience,
    speechFrequency: normalizeFictionalVolume(update.speechFrequency,current.speechFrequency),
    thoughts: update.thoughts ?? current.thoughts,
    workOnly: update.workOnly ?? current.workOnly,
    speech: update.speech ?? current.speech,
    sceneSounds: update.sceneSounds ?? current.sceneSounds,
    humanVolume: normalizeFictionalVolume(update.humanVolume,current.humanVolume),
    sceneVolume: normalizeFictionalVolume(update.sceneVolume,current.sceneVolume),
    fictional: update.fictional ?? current.fictional,
    fictionalVolume: normalizeFictionalVolume(update.fictionalVolume, current.fictionalVolume),
    crew: update.crew && crews.includes(update.crew) ? update.crew : current.crew,
  };
  applyPreferences(next);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({...next,version:3}));
  } catch {
    // A restricted browser still keeps the current map session usable.
  }
}

export function subscribeCityPreferences(listener: PreferenceListener): () => void {
  preferenceListeners.add(listener);
  return () => { preferenceListeners.delete(listener); };
}

export function subscribeCityThought(heroId: string, listener: ThoughtListener): () => void {
  const subscribers = thoughtListeners.get(heroId) ?? new Set<ThoughtListener>();
  subscribers.add(listener);
  thoughtListeners.set(heroId, subscribers);
  listener(getCityPreferences().thoughts && activeThought?.heroId === heroId ? activeThought.line : null);
  return () => {
    subscribers.delete(listener);
    if (!subscribers.size) {
      thoughtListeners.delete(heroId);
      dismissCityHeroCues(heroId);
    }
  };
}

type SpeechResult = 'spoken' | 'unavailable' | 'busy';

function say(heroId: string, text: string, level = 1): SpeechResult {
  const settings = getCityPreferences();
  if (!settings.speech || settings.humanVolume === 0 || document.hidden) return 'unavailable';
  if (isCityDialectBusy()) return 'busy';
  setCitySoundVolume('human',settings.humanVolume/100 * level);
  return playCityHumanClip(heroId,text);
}

// A status refresh can report one current iteration. A first or reconnected snapshot only establishes a baseline.
export function observeCityActiveWork(lanes: readonly WorkLane[] | null, bindings: readonly WorkBinding[]) {
  if (!lanes || typeof document === 'undefined' || document.hidden) {
    workSnapshot = null;
    workStates.clear();
    return;
  }
  if (lanes === workSnapshot) return;
  workSnapshot = lanes;
  const prefs = getCityPreferences();
  const audible = prefs.speech && prefs.humanVolume > 0;
  const next = new Map<string, WorkState>();
  for (const lane of lanes) {
    const prior = workStates.get(lane.id);
    const pending = audible && prior?.projectId === lane.parentId && prior.state !== 'seen';
    next.set(lane.id, { projectId: lane.parentId, state: !lane.inIteration ? 'idle' : pending ? 'pending' : 'seen' });
  }
  workStates = next;
  const now = performance.now();
  if (!audible || conversationPreview || now - lastMapSpeech < citySpeechInterval(prefs) ||
      waitingThoughts.some(item => item.priority && item.expires > now)) return;
  for (const { heroId, laneId, projectId } of bindings) {
    const work = workStates.get(laneId);
    if (work?.state !== 'pending' || work.projectId !== projectId || !thoughtListeners.has(heroId)) continue;
    const result = say(heroId, ACTIVE_WORK_LINE);
    if (result === 'busy') return;
    if (result !== 'spoken') continue;
    work.state = 'seen';
    lastMapSpeech = now;
    return;
  }
}

export function playCitySystemVoice(text: string): SpeechResult {
  const result = say(CITY_SYSTEM_NARRATOR, text);
  if (result === 'spoken') lastMapSpeech = performance.now();
  return result;
}

export async function previewCitySpeech(heroId = '01-vabes'): Promise<SpeechResult> {
  const prefs = getCityPreferences();
  if (!prefs.speech) return 'unavailable';
  await armCityDialect(false,true);
  if (!getCityPreferences().speech) return 'unavailable';
  const text = previewCityHumanText(heroId,localCityRoleLine(heroId,prefs.style));
  return text ? say(heroId,text) : 'unavailable';
}

export function unlockCityDialect() {
  const prefs = getCityPreferences();
  if (prefs.fictional || prefs.speech || prefs.sceneSounds) {
    void armCityDialect(prefs.fictional,prefs.speech);
  }
}

export async function previewCityScene(): Promise<SpeechResult> {
  if (!getCityPreferences().sceneSounds || !await armCityDialect(false)) return 'unavailable';
  return sceneSound('dance');
}

function sceneSound(sound: CitySceneSound, level = 1): SpeechResult {
  const prefs = getCityPreferences();
  if (!prefs.sceneSounds || prefs.sceneVolume === 0) return 'unavailable';
  setCitySoundVolume('scene',prefs.sceneVolume/100 * level);
  return playCitySceneSound(sound);
}

const SCENE_CUES: Readonly<Record<string, CitySceneSound | undefined>> = {
  dance:'dance', teamCheer:'cheer', highfive:'cheer', bananaToss:'toss', shareGingerbread:'snack',
  cycleRide:'wheels', dumpGravel:'excavator', waterPlant:'water',
  hammer:'hammer', saw:'saw', teamSaw:'saw', drill:'drill', weld:'welding', brick:'brick', cable:'cable',
  cutTile:'tile', paint:'paint', paintStencil:'paint', liftModule:'assembly', hoistGirder:'assembly',
  excavate:'excavator', loadAggregate:'excavator', mixConcrete:'concrete', pourFoundation:'concrete',
  compactRoad:'roller', rollAsphalt:'roller',
  calibrateGate:'cable', releaseLever:'assembly', patchPanel:'drill', probeFoundation:'hammer',
};

function babble(heroId: string, pitch: number, cue?: CityCue, level = 1): SpeechResult {
  const prefs = getCityPreferences();
  if (!prefs.fictional || prefs.fictionalVolume === 0) return 'unavailable';
  setCityDialectVolume(prefs.fictionalVolume/100 * level);
  const rate = cue?.kind === 'complete' ? 1.16 : cue?.kind === 'peer' ? 1.12 : cue?.kind === 'work' ? 1.06 : 1;
  const recording = playCityRecordedDialect(heroId,rate);
  return recording === 'unavailable' ? playCityChirp(parseInt(heroId,10) || 0,pitch) : recording;
}

export async function previewCityDialect(heroId = '01-vabes'): Promise<SpeechResult> {
  if (!getCityPreferences().fictional || !await armCityDialect()) return 'unavailable';
  return babble(heroId,cityHero(heroId)?.pitch ?? 1);
}

/** Cancel only this explicit two-hero audition, never an unrelated human reply. */
export function stopCityConversationPreview() {
  conversationPreview?.finish('canceled');
}

/** A bounded audition of two distinct fictional voices through the normal shared audio channel. */
export function previewCityConversation(heroId = '01-vabes'): Promise<SpeechResult | 'canceled'> {
  const replacing = !!conversationPreview;
  stopCityConversationPreview();
  const prefs = getCityPreferences();
  if (!prefs.fictional || prefs.fictionalVolume === 0 || document.hidden) return Promise.resolve('unavailable');
  if (!replacing && isCityDialectBusy()) return Promise.resolve('busy');
  const lead = cityHero(heroId) ? heroId : '01-vabes';
  const partner = [...thoughtListeners.keys()].find(id => id !== lead && cityHero(id))
    ?? (lead === '01-vabes' ? '03-ada' : '01-vabes');
  clearThought();
  return new Promise(resolve => {
    const preview: ConversationPreview = {
      deadline: 0, playing: false,
      finish(result) {
        if (conversationPreview !== preview) return;
        conversationPreview = null;
        window.clearTimeout(preview.deadline);
        if (preview.timer !== undefined) window.clearTimeout(preview.timer);
        if (result !== 'spoken' && preview.playing) stopCityDialect('fictional');
        preview.wake?.();
        resolve(result);
        queueMicrotask(showNextThought);
      },
    };
    conversationPreview = preview;
    preview.deadline = window.setTimeout(() => preview.finish('unavailable'), 20_000);
    const current = () => conversationPreview === preview && !document.hidden && getCityPreferences().fictional && getCityPreferences().fictionalVolume > 0;
    const pause = (milliseconds: number) => new Promise<void>(wake => {
      preview.wake = wake;
      preview.timer = window.setTimeout(() => { preview.timer = undefined; preview.wake = undefined; wake(); }, milliseconds);
    });
    const waitForChannel = async () => {
      while (current() && isCityDialectBusy()) await pause(Math.max(35, Math.min(250, Math.ceil(cityAudioWaitMs()) + 25)));
      return current();
    };
    void (async () => {
      try {
        if (!await armCityDialect() || !current()) { preview.finish('unavailable'); return; }
        for (const [index, id] of [lead, partner].entries()) {
          if (!await waitForChannel()) { preview.finish('canceled'); return; }
          const result = babble(id, cityHero(id)?.pitch ?? 1, {heroId:id,kind:'peer',reply:index === 1}, 1);
          if (result !== 'spoken') { preview.finish(result); return; }
          preview.playing = true;
          if (!await waitForChannel()) { preview.finish('canceled'); return; }
          preview.playing = false;
        }
        preview.finish('spoken');
      } catch { preview.finish('unavailable'); }
    })();
  });
}

function displayProjectName(name: string | undefined): string {
  return (name ?? '').replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '').trim().replace(/\s+/g, ' ').slice(0, 38).replace(/[\uD800-\uDBFF]$/, '');
}

const SPOKEN_EXCHANGES = new Set(['canteenToast', 'shareGingerbread', 'fistbump', 'highfive', 'chessBreak', 'kioskJam', 'tableBlueprint', 'lunchThief', 'portableQueue', 'helmetMixup', 'tapeTangle', 'clubFoam', 'clubCourier', 'projectWork']);
const QUIET_PEER_SCENES = new Set([...SPOKEN_EXCHANGES, 'kioskSnack', 'dance', 'teamCheer', 'bananaToss']);

function playMapCue(cue: ConversationCue, line: string, pitch: number, now: number): true | string | undefined {
  const prefs = getCityPreferences();
  const spokenReply = cue.reply && cue.leadAudible && !!cue.action && SPOKEN_EXCHANGES.has(cue.action);
  if ((cue.reply && !spokenReply) || cue.kind === 'idle' || isCityDialectBusy()) return;
  const allowVoice = spokenReply || cue.manual || now - lastMapSpeech >= citySpeechInterval(prefs);
  const level = prefs.ambience === 'focus' ? .55 : .75;
  const social = cue.kind === 'peer' && !!cue.action && QUIET_PEER_SCENES.has(cue.action) ||
    cue.kind === 'work' && !!cue.partnerId && cue.action === 'projectWork';
  // Quiet fictional conversation must not be starved by a matching human recording.
  const socialDialect = prefs.style !== 'professional' && prefs.fictional && (cue.reply ? cue.leadDialect : social);
  if (allowVoice && socialDialect && babble(cue.heroId,pitch,cue,1) === 'spoken') {
    lastMapSpeech = now;
    return pickCityDialect(cue,ordinal).text;
  }
  const visualWork = cue.kind === 'work' && cue.action === 'projectWork';
  if (allowVoice && !visualWork && cue.kind !== 'decision' && !cue.leadDialect && say(cue.heroId,line,1) === 'spoken') {
    lastMapSpeech = now;
    return true;
  }
  if (cue.reply || prefs.style === 'professional') return;
  const dialect = prefs.fictional && (social || cue.kind === 'complete' || cue.manual ||
    (cue.kind === 'work' && (prefs.ambience === 'lively' || ordinal % 3 === 1)));
  const sceneAction = cue.sceneAction ?? cue.action;
  const sound = sceneAction ? SCENE_CUES[sceneAction] : undefined;
  const allowScene = cue.manual || now - lastSceneSound >= RHYTHM[prefs.ambience].sound;
  if (allowScene && sound === 'dance' && sceneSound(sound,level) === 'spoken') {
    lastSceneSound = now;
    return;
  }
  if (allowVoice && dialect && babble(cue.heroId,pitch,cue,1) === 'spoken') {
    lastMapSpeech = now;
    return pickCityDialect(cue,ordinal).text;
  }
  if (allowScene && sound && sceneSound(sound,level) === 'spoken') lastSceneSound = now;
}

/** Emit locally written captions. Project data is limited to display and never goes to speech. */
export function emitCityCue(cue: ConversationCue): CityThoughtLine | null {
  if (typeof document === 'undefined' || document.hidden || !thoughtListeners.has(cue.heroId)) return null;
  const prefs = getCityPreferences();
  if (prefs.workOnly && (cue.kind === 'idle' || cue.kind === 'peer')) return null;
  if (!prefs.thoughts && !prefs.speech && !prefs.fictional && !prefs.sceneSounds) return null;
  const hero = cityHero(cue.heroId);
  if (!hero) return null;

  const priority = cue.kind === 'alert' || cue.kind === 'decision' || cue.kind === 'complete' ? 2
    : cue.kind === 'progress' || cue.kind === 'handoff' || cue.kind === 'deployed' || cue.kind === 'fixed' || cue.action === 'cycleStart' ? 1 : 0;
  if (conversationPreview) {
    if (priority) stopCityConversationPreview();
    else return null;
  }
  const now = performance.now();
  // Ambient/manual scenes must not repeatedly take the channel before a queued real event.
  if (!priority && waitingThoughts.some(item => item.priority && item.expires > now)) return null;
  const rhythm = RHYTHM[prefs.ambience];
  const scale = speechIntervalScale(prefs.speechFrequency);
  if (!priority && !cue.reply && !cue.manual) {
    if (now - lastAmbient < rhythm.thought * scale || now - (heroLastCue.get(cue.heroId) ?? -Infinity) < rhythm.hero * scale) return null;
    if (prefs.ambience === 'focus' && (cue.kind === 'idle' ||
        (cue.kind === 'peer' && (!cue.action || !QUIET_PEER_SCENES.has(cue.action))))) return null;
  }
  const eventKey = priority ? JSON.stringify([cue.kind,cue.projectName,cue.action]) : null;
  if (eventKey && now - (recentEvents.get(eventKey) ?? -Infinity) < (priority === 2 ? 25_000 : 75_000)) return null;
  const audioWait = priority ? prioritySpeechWait(now) : 0;
  if (activeThought || audioWait > 0) {
    const key = eventKey ?? JSON.stringify([cue.heroId,cue.kind,cue.action,cue.projectName,cue.reply]);
    waitingThoughts = waitingThoughts.filter(item => item.expires > now);
    if (waitingThoughts.some(item => item.key === key || (!priority && !cue.reply && !cue.manual && !item.priority && !item.cue.reply && !item.cue.manual))) return null;
    waitingThoughts.push({cue,key,priority,expires:now + (priority ? 45_000 : cue.manual || cue.reply ? 18_000 : 9_000)});
    waitingThoughts.sort((a,b) => b.priority - a.priority);
    waitingThoughts.length = Math.min(waitingThoughts.length,8);
    if (!activeThought) wakeWaitingThoughts(audioWait);
    return null;
  }
  const chosen = pickCityLine(cue, prefs.style, ++ordinal);
  if (!chosen) return null;
  if (eventKey) {
    for (const [key, at] of recentEvents) if (now - at >= 75_000) recentEvents.delete(key);
    recentEvents.set(eventKey,now);
  }
  const playback = playMapCue(cue,chosen.text,hero.pitch,now);
  const line: CityThoughtLine = {
    ...chosen, hero: hero.name, project: displayProjectName(cue.projectName), kind: cue.kind,
    dialect: typeof playback === 'string' ? playback : undefined, actionLabel: cue.actionLabel,
  };

  const partner = cue.partnerId;
  const spokenExchange = !!cue.action && SPOKEN_EXCHANGES.has(cue.action) && prefs.style !== 'professional';
  const leadDialect = typeof playback === 'string';
  const leadAudible = spokenExchange && (playback === true || leadDialect);
  const allowReply = leadAudible || (prefs.thoughts && (spokenExchange || prefs.ambience === 'lively' || cue.manual));
  const reply = allowReply && (cue.kind === 'peer' || cue.kind === 'work' && cue.action === 'projectWork') && !cue.reply && partner && partner !== cue.heroId && thoughtListeners.has(partner)
    ? { ...cue, heroId: partner, partnerId: cue.heroId, reply: true, leadAudible, leadDialect } : undefined;
  if (prefs.thoughts || reply) {
    const duration = leadDialect ? Math.max(1_200, cityAudioWaitMs() + 80)
      : Math.max(3_800, Math.min(6_500, line.text.length * 60));
    const timer = window.setTimeout(() => finishCityTurn(reply), duration);
    activeThought = { heroId: cue.heroId, line, timer };
    if (prefs.thoughts) publishThought(cue.heroId, line);
  }
  heroLastCue.set(cue.heroId, now);
  if (!priority) lastAmbient = now;
  return line;
}
