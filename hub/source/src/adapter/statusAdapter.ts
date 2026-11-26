/**
 * Pure adapter: board snapshot (GET /api/status) -> read-only view model for the Galaxy map.
 * No I/O, no clocks: `now` is passed in, so the same input always gives the same output.
 * Facts only: nothing here invents delivery/receipt events or progress the board did not report.
 */
import { repairDoubleEncoding } from './textRepair';
import { projectReadiness } from '../layout/construction';
import type {
  AlertLevel,
  AlertView,
  GalaxyView,
  HeroId,
  HeroRef,
  HubView,
  LaneView,
  ProjectReadinessDetails,
  ProjectView,
  RawLane,
  RawProject,
  RawResult,
  RawStatus,
  ResultView,
  StatusKey,
  StatusView,
  WhatsNewView,
} from './types';

function parseReadinessDetails(raw: unknown): ProjectReadinessDetails | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  const nonnegative = (input: unknown) => typeof input === 'number' && Number.isFinite(input) && input >= 0 ? input : null;
  const label = (input: unknown) => typeof input === 'string' && input.trim() ? input.trim() : null;
  const plannedWeight = nonnegative(value.plannedWeight);
  const missing = nonnegative(value.missingEvidenceWeight);
  return {
    computed: projectReadiness(value.computed),
    accepted: projectReadiness(value.accepted),
    scopeRevision: label(value.scopeRevision),
    basis: label(value.basis),
    checkedAt: nonnegative(value.checkedAt),
    plannedWeight,
    missingEvidenceWeight: missing !== null && plannedWeight !== null && missing <= plannedWeight ? missing : null,
    evidence: label(value.evidence),
    validation: label(value.validation),
    ownerAcceptance: label(value.ownerAcceptance),
  };
}

export const PRIORITY_PROJECT_KEY = 'luna';
export const RAM_LOW_GB = 4.5;
export const RECENT_LIMIT = 10;
const HUB_PROJECT_NAMES = ['все проекты', 'all projects', '*'];

export const STATUS_LABEL: Record<StatusKey, string> = {
  working: 'работает',
  idle: 'ждёт',
  paused: 'пауза',
  limit: 'лимит',
  help: 'нужна помощь',
  off: 'выключен',
  nodata: 'нет данных',
};

export const STATUS_ORDER: StatusKey[] = ['working', 'idle', 'paused', 'limit', 'help', 'off', 'nodata'];

export const STATUS_MEANING: Record<StatusKey, string> = {
  working: 'идёт итерация',
  idle: 'цикл жив: пауза или нет задач',
  paused: 'не хватает памяти, цикл ждёт',
  limit: 'лимит дня или провайдера',
  help: 'завис, упал или остановлен защитой',
  off: 'выключен кнопкой на табло',
  nodata: 'табло не прислало состояние',
};

/** Short Russian tags for the terminal view (log column, ≤ 10 characters). */
export const RESULT_TAG: Record<string, string> = {
  IMPLEMENT: 'код',
  REVIEW: 'ревью',
  REVIEWSEC: 'ревью/без',
  'REVIEW-SEC': 'ревью/без',
  VALIDATE: 'проверка',
  FIX: 'исправл.',
  BLOCKED: 'блок',
  IDLE: 'простой',
  RELEASE: 'выпуск',
  PLAN: 'план',
  POSTREVIEW: 'пост-ревью',
  STATUS: 'статус',
  READY: 'готово',
  DECIDE: 'решение',
  NONE: 'без отчёта',
};

export const OPUS_HERO_ID = '09-adam';

export const HERO_NAMES: Record<HeroId, string> = {
  '01-vabes': 'Vabes',
  '03-ada': 'Ada',
  '04-ori': 'Ori',
  '05-evi': 'Evi',
  '07-pip': 'Pip',
  '09-adam': 'Adam',
};

const RESULT_TEMPLATES: Record<string, string> = {
  IMPLEMENT: 'сделал {item}',
  REVIEW: 'проверил {item}',
  REVIEWSEC: 'проверил {item}',
  'REVIEW-SEC': 'проверил {item}',
  VALIDATE: 'проверил {item}',
  FIX: 'исправил {item}',
  BLOCKED: 'застрял на {item}',
  IDLE: 'ждёт задач',
  RELEASE: 'выпуск {item}',
  PLAN: 'план {item}',
  POSTREVIEW: 'проверил выпуск {item}',
  STATUS: 'обновил статус',
  READY: 'готово: {item}',
  DECIDE: 'решение {item}',
  NONE: 'итерация без отчёта',
};

const TYPE_LABEL: Record<string, string> = {
  IMPLEMENT: 'код',
  REVIEW: 'ревью',
  REVIEWSEC: 'ревью безопасности',
  'REVIEW-SEC': 'ревью безопасности',
  VALIDATE: 'проверки',
  FIX: 'исправления',
  BLOCKED: 'блоки',
  IDLE: 'простой',
  RELEASE: 'выпуски',
  PLAN: 'планы',
  POSTREVIEW: 'проверки выпуска',
  STATUS: 'статусы',
  READY: 'готово',
  DECIDE: 'решения',
  NONE: 'без отчёта',
};

const ROLE_WORDS: Record<string, string> = {
  coder: 'код',
  code: 'код',
  reviewer: 'ревью',
  review: 'ревью',
  architect: 'архитектор',
  release: 'выпуск',
  writer: 'статьи',
  planner: 'планы',
  tester: 'тесты',
};

const PIPELINE_LABELS: Array<[string, string]> = [
  ['written', 'написано'],
  ['inReview', 'на проверке'],
  ['needsFix', 'нужна доработка'],
  ['readyNotReleased', 'готово, не выпущено'],
  ['released24h', 'выпущено за сутки'],
  ['verifiedByOwner', 'проверено владельцем'],
];

const QUEUE_LABELS: Array<[string, string]> = [
  ['ready', 'готово к работе'],
  ['needsPlan', 'нужен план'],
  ['needsBuild', 'нужна сборка'],
  ['needsOwner', 'ждёт владельца'],
];

const SUMMARY_LABELS: Array<[string, string]> = [
  ['working', 'в итерации'],
  ['idle', 'ждут (вкл. паузу между итерациями)'],
  ['cap', 'лимит'],
  ['stopped', 'остановлены'],
  ['stuck', 'зависли'],
  ['attention', 'требуют внимания'],
  ['warn', 'предупреждения'],
  ['releasesToday', 'выпусков сегодня'],
  ['blockedToday', 'блоков сегодня'],
  ['unitsToday', 'результатов сегодня'],
];

/* ---------- small helpers ---------- */

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function bool(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function time(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value) {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function list<T>(value: T[] | null | undefined): T[] {
  return Array.isArray(value) ? value : [];
}

interface RepairLog {
  fields: string[];
  layers: number;
}

function text(value: unknown, field: string, log: RepairLog): string {
  // Repair before trimming: a double-encoded string can legitimately end in U+00A0 (byte 0xA0).
  const raw = typeof value === 'string' ? value : '';
  if (!raw.trim()) return '';
  const fixed = repairDoubleEncoding(raw);
  if (fixed.repaired) {
    log.fields.push(field);
    log.layers = Math.max(log.layers, fixed.layers);
  }
  return fixed.text.trim();
}

/** The board cuts alert texts at 160 characters; mark the cut instead of showing «…(HO». */
export const BOARD_TEXT_LIMIT = 160;
function markCut(value: string): string {
  return value.length >= BOARD_TEXT_LIMIT && !/[.!?…)»]$/.test(value) ? `${value}…` : value;
}

function isMostlyLatin(value: string): boolean {
  const latin = (value.match(/[A-Za-z]/g) ?? []).length;
  const cyr = (value.match(/[А-Яа-яЁё]/g) ?? []).length;
  return latin >= 20 && latin > cyr * 2;
}

/** Russian plural: plural(5, ['текст', 'текста', 'текстов']) -> 'текстов'. */
export function plural(n: number, forms: [string, string, string]): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

function words(value: string): string[] {
  return value.split(/\s+/).filter(Boolean);
}

/**
 * First clause of the blocker, at most `max` words. Parenthetical details are dropped first when
 * the clause is too long for one card line; the full text stays in the tooltip and the inspector.
 */
export function shortBlocker(value: string, max = 10, maxChars = 42): string {
  if (!value) return '';
  let first = value.split(/;\s|:\s|\s[—–]\s|\.\s/)[0].trim();
  if (words(first).length > max || first.length > maxChars) {
    const withoutParens = first.replace(/\s*\([^)]*\)/g, '').replace(/\s{2,}/g, ' ').trim();
    if (withoutParens) first = withoutParens;
  }
  let w = words(first);
  let cut = w.length > max;
  if (cut) w = w.slice(0, max);
  // Still too long for one line: cut at a word boundary instead of mid-word.
  while (w.length > 1 && w.join(' ').length > maxChars - 1) {
    w = w.slice(0, -1);
    cut = true;
  }
  return cut ? `${w.join(' ').replace(/[,;:—–-]+$/, '')}…` : first;
}

/** Hide long commit hashes in owner-facing text (they stay in «Подробнее»). */
export function maskHashes(value: string): string {
  return value.replace(/\b(?=[0-9a-f]*[a-f])(?=[0-9a-f]*\d)[0-9a-f]{12,40}\b/gi, '…');
}

/** «19 мин назад», «3 ч назад», «2 дн назад» relative to the data's own time. */
export function agoText(at: number | null, now: number): string {
  if (at === null) return 'время неизвестно';
  const min = Math.max(0, Math.round((now - at) / 60000));
  if (min < 1) return 'только что';
  if (min < 60) return `${min} мин назад`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} ч назад`;
  return `${Math.floor(hours / 24)} дн назад`;
}

export function minutesText(min: number | null): string {
  if (min === null) return 'нет данных';
  if (min < 1) return 'меньше минуты';
  if (min < 60) return `${Math.round(min)} мин`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h} ч ${m} мин` : `${h} ч`;
}

function alertLevel(level: string): AlertLevel {
  const l = level.toLowerCase();
  if (l === 'red' || l === 'danger' || l === 'error') return 'red';
  if (l === 'orange' || l === 'amber' || l === 'yellow' || l === 'warn') return 'orange';
  if (l === 'gray' || l === 'grey') return 'gray';
  return 'info';
}

/* ---------- lanes ---------- */

export const HUB_NO_ITERATION_HINT =
  'Сейчас никто не в итерации: циклы ждут задач или паузу между итерациями';

export function hubNoIterationHint(working: number | null | undefined, idle: number | null | undefined): string | null {
  const w = working ?? 0;
  const i = idle ?? 0;
  if (w === 0 && i > 0) return HUB_NO_ITERATION_HINT;
  return null;
}

export function laneStatus(lane: RawLane): StatusView {
  const state = str(lane.state).toLowerCase();
  const power = str(lane.power).toLowerCase();
  const note = str(lane.note);
  const iterMin = num(lane.iterMin);
  const make = (key: StatusKey, reason: string): StatusView => ({ key, label: STATUS_LABEL[key], reason });

  if (state === 'memhold' || power === 'memhold' || /memhold/i.test(note)) {
    return make('paused', note || 'мало свободной памяти — цикл ждёт');
  }
  if (['stuck', 'down', 'hold', 'error', 'crashed', 'dead', 'failed'].includes(state) || power === 'hold' || /auto-?stop/i.test(note)) {
    const fallback = state === 'stuck' ? 'цикл завис' : state === 'down' ? 'процесс цикла не отвечает' : 'остановлен защитой — ждёт разбора';
    return make('help', note || fallback);
  }
  if (['stopped', 'off', 'disabled'].includes(state) || power === 'off' || power === 'stopped') {
    return make('off', note || 'выключен кнопкой на табло');
  }
  if (state === 'cap' || state === 'limit' || state === 'quota') return make('limit', note || 'исчерпан лимит');
  if (state === 'working') return make('working', iterMin !== null ? `идёт итерация · ${minutesText(iterMin)}` : 'идёт итерация');
  if (state === 'pause') return make('idle', 'пауза между итерациями');
  if (state === 'idle') return make('idle', note || 'нет задач');
  return make('nodata', state ? `неизвестное состояние «${state}»` : 'табло не прислало состояние');
}

function roleRu(role: string): string {
  if (!role) return '';
  return role
    .split(/\s*\+\s*/)
    .map((part) => ROLE_WORDS[part.toLowerCase()] ?? part)
    .join(' и ');
}

function laneNames(lane: RawLane): { laneName: string; roleRu: string; title: string } {
  let laneName = str(lane.lane) || (str(lane.letter) ? `Линия ${str(lane.letter)}` : 'Линия');
  let role = roleRu(str(lane.role));
  const parts = laneName.split(/\s+[—–-]\s+/);
  if (parts.length > 1) {
    laneName = parts[0];
    role = parts.slice(1).join(' — ');
  }
  return { laneName, roleRu: role, title: role ? `${laneName} · ${role}` : laneName };
}

function vendorLabel(vendor: string, model: string): string {
  const v = vendor.toLowerCase();
  const m = model.toLowerCase();
  if (v === 'cursor') return 'Cursor';
  if (v === 'codex') return 'Codex';
  if (v === 'claude') return m.includes('opus') ? 'Claude Opus' : m.includes('sonnet') ? 'Claude Sonnet' : 'Claude';
  return vendor || 'не указан';
}

/** Provisional hero casting (owner has not approved roles yet; the legend says so). */
export function heroFor(lane: RawLane): HeroRef {
  const letter = str(lane.letter).toUpperCase();
  const name = str(lane.lane);
  const vendor = str(lane.vendor).toLowerCase();
  const model = str(lane.model).toLowerCase();
  let id: HeroId | null = null;
  if (letter === 'SEO' || /\bseo\b/i.test(name)) id = '07-pip';
  else if (vendor === 'cursor') id = '03-ada';
  else if (vendor === 'codex') id = '05-evi';
  else if (vendor === 'claude' && model.includes('opus')) id = OPUS_HERO_ID;
  else if (vendor === 'claude') id = '04-ori';
  if (id) return { id, name: HERO_NAMES[id], initial: HERO_NAMES[id][0] };
  const initial = (letter || name || '?').charAt(0).toUpperCase();
  return { id: null, name: 'герой не назначен', initial };
}

export function resultLine(type: string, item: string, label: string): string {
  const template = RESULT_TEMPLATES[type] ?? `${(label || type || 'результат').toLowerCase()} {item}`;
  const filled = item ? template.replace('{item}', item) : template.replace(/(?:\s+на)?:?\s*\{item\}/, '');
  return filled.trim();
}

function resultView(raw: RawResult, log: RepairLog, field: string): ResultView {
  const type = str(raw.type).toUpperCase() || 'NONE';
  const item = str(raw.item);
  const label = str(raw.label);
  const ru = text(raw.ru, field, log);
  const plain = resultLine(type, item, label);
  return {
    at: time(raw.t),
    type,
    line: ru || plain,
    plain,
    ru,
    item,
    durMin: num(raw.dur),
  };
}

function laneId(lane: RawLane, index: number, taken: Set<string>): string {
  const n = num(lane.n);
  let id = n !== null ? `lane:${n}` : `lane:${(str(lane.key) || 'x').replace(/[^A-Za-z0-9_-]/g, '')}-${index}`;
  if (taken.has(id)) id = `${id}-${index}`;
  taken.add(id);
  return id;
}

function laneView(
  lane: RawLane,
  id: string,
  parentId: string,
  projectName: string,
  log: RepairLog,
): LaneView {
  const names = laneNames(lane);
  const model = str(lane.model);
  const vendor = str(lane.vendor);
  const recent = list(lane.recent)
    .map((r, i) => resultView(r, log, `${names.title}: результат ${i + 1}`))
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
    .slice(0, RECENT_LIMIT);
  const last = lane.lastResult ? resultView(lane.lastResult, log, `${names.title}: последний результат`) : recent[0] ?? null;
  const byType = Object.entries(lane.byType ?? {})
    .filter(([, count]) => typeof count === 'number' && count > 0)
    .map(([type, count]) => ({ type, label: TYPE_LABEL[type.toUpperCase()] ?? type.toLowerCase(), count }))
    .sort((a, b) => b.count - a.count);
  const state = str(lane.state);
  const details: Array<[string, string]> = [
    ['номер линии', num(lane.n)?.toString() ?? '—'],
    ['ключ проекта', str(lane.key) || '—'],
    ['буква', str(lane.letter) || '—'],
    ['state / power', `${state || '—'} / ${str(lane.power) || '—'}`],
    ['vendor / model', `${vendor || '—'} / ${model || '—'}`],
    ['inIteration / procAlive', `${String(bool(lane.inIteration) ?? '—')} / ${String(bool(lane.procAlive) ?? '—')}`],
  ];
  if (last) details.push(['последний результат', `${last.type}${last.item ? ` ${last.item}` : ''}`]);
  return {
    id,
    n: num(lane.n),
    parentId,
    projectName,
    title: names.title,
    laneName: names.laneName,
    roleRu: names.roleRu,
    vendorLabel: vendorLabel(vendor, model),
    model,
    hero: heroFor(lane),
    status: laneStatus(lane),
    inIteration: state.toLowerCase() === 'working',
    iterMin: num(lane.iterMin),
    cap: num(lane.cap),
    capUsed: num(lane.capUsed),
    doneToday: num(lane.doneToday),
    last,
    note: text(lane.note, `${names.title}: заметка`, log),
    waiting: text(lane.waiting, `${names.title}: ожидание`, log),
    alerts: list(lane.alerts)
      .map((a) => ({ level: alertLevel(str(a.level)), text: markCut(text(a.text, `${names.title}: тревога`, log)) }))
      .filter((a) => a.text),
    logAgeMin: num(lane.logAgeMin),
    procAlive: bool(lane.procAlive),
    recent,
    byType,
    details,
  };
}

/* ---------- projects ---------- */

function releaseFor(project: { key: string; name: string }, release: string): { rc: string; raw: string } | null {
  if (!release) return null;
  const rc = /\brc\d+\b/i.exec(release)?.[0] ?? '';
  const mentionsProject = release.toLowerCase().includes(project.name.toLowerCase());
  if (mentionsProject || (rc && project.key === PRIORITY_PROJECT_KEY)) return { rc: rc || release.split(/\s+/)[0], raw: release };
  return null;
}

function projectView(raw: RawProject, index: number, release: string, log: RepairLog): ProjectView {
  const key = str(raw.key) || `project-${index + 1}`;
  const name = str(raw.name) || key;
  const s = raw.status ?? {};
  const goal = text(s.goal, `${name}: цель`, log);
  const blocker = text(s.blocker, `${name}: что мешает`, log);
  const whatsNew: WhatsNewView[] = list(s.whatsNew)
    .map((w, i) => ({
      at: time(w.at),
      rc: str(w.rc),
      text: text(w.text, `${name}: что нового ${i + 1}`, log),
      where: text(w.where, `${name}: где посмотреть ${i + 1}`, log),
    }))
    .filter((w) => w.text)
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  const lc = s.lastConfirmed;
  const lastConfirmed = lc && str(lc.text)
    ? { text: text(lc.text, `${name}: последнее подтверждённое`, log), at: time(lc.at), evidence: str(lc.evidence) }
    : null;
  const pick = (source: Record<string, number | null> | null | undefined, labels: Array<[string, string]>) =>
    labels.map(([field, label]) => ({ label, value: num(source?.[field]) }));
  const releaseInfo = releaseFor({ key, name }, release);
  const details: Array<[string, string]> = [
    ['ключ', key],
    ['обновлено', str(s.updated) || '—'],
  ];
  if (lastConfirmed && maskHashes(lastConfirmed.text) !== lastConfirmed.text) {
    details.push(['подтверждение (полностью)', lastConfirmed.text]);
  }
  if (lastConfirmed?.evidence) details.push(['подтверждение (источник)', lastConfirmed.evidence]);
  if (releaseInfo) details.push(['выпуск (как пишет табло)', releaseInfo.raw]);
  const readinessDetails = parseReadinessDetails(raw.readinessDetails);
  return {
    id: `project:${key}`,
    key,
    name,
    priority: key.toLowerCase() === PRIORITY_PROJECT_KEY,
    readiness: readinessDetails ? readinessDetails.computed : projectReadiness(raw.readiness),
    readinessDetails,
    goal,
    blocker,
    blockerShort: shortBlocker(blocker),
    nextStep: text(s.nextStep, `${name}: следующий шаг`, log),
    whatsNew,
    lastConfirmed,
    pipeline: pick(s.pipeline, PIPELINE_LABELS),
    queue: pick(s.queue, QUEUE_LABELS),
    updatedAt: time(s.updated),
    laneIds: [],
    inIterationCount: 0,
    release: releaseInfo,
    repairedFields: [],
    details,
  };
}

/* ---------- whole snapshot ---------- */

export interface AdapterOptions {
  projectKey?: string;
  /** "Now" for relative times. Use the data's own capture/fetch time, not the viewer's clock. */
  now?: number;
}

export function buildGalaxyView(raw: RawStatus, options: AdapterOptions = {}): GalaxyView {
  const projectKey = options.projectKey?.trim().toLowerCase();
  if (projectKey) {
    const project = list(raw.projects).find(row => str(row.key).toLowerCase() === projectKey);
    const name = str(project?.name).toLowerCase();
    raw = {
      capturedAt: raw.capturedAt, version: raw.version,
      projects: project ? [project] : [],
      lanes: project ? list(raw.lanes).filter(lane => {
        const laneProject = str(lane.project).toLowerCase();
        return !HUB_PROJECT_NAMES.includes(laneProject) &&
          ((name && laneProject === name) || str(lane.key).toLowerCase() === projectKey);
      }) : [],
    };
  }
  const capturedAt = time(raw.capturedAt);
  const now = options.now ?? capturedAt ?? 0;
  const machine = raw.machine ?? {};
  const release = str(machine.release);
  const notes: string[] = [];

  // Projects: the priority project first, the rest in board order.
  const projectLogs: RepairLog[] = [];
  const projects = list(raw.projects).map((p, i) => {
    const log: RepairLog = { fields: [], layers: 0 };
    projectLogs.push(log);
    const view = projectView(p, i, release, log);
    view.repairedFields = log.fields;
    return view;
  });
  projects.forEach((p, i) => {
    const log = projectLogs[i];
    if (log.fields.length) {
      notes.push(
        `Проект «${p.name}»: ${log.fields.length} ${plural(log.fields.length, ['текст пришёл', 'текста пришли', 'текстов пришли'])} в повреждённой кодировке (UTF-8, ${log.layers} раз прочитанный как Windows-1251) — восстановлены без потерь.`,
      );
    }
    const latin = [
      ['следующий шаг', p.nextStep],
      ['последнее подтверждённое', p.lastConfirmed?.text ?? ''],
    ].filter(([, v]) => isMostlyLatin(v));
    if (latin.length) notes.push(`Проект «${p.name}»: ${latin.map(([f]) => `«${f}»`).join(' и ')} — на английском, не на простом русском.`);
  });
  projects.sort((a, b) => Number(b.priority) - Number(a.priority));

  // Lanes.
  const taken = new Set<string>();
  const laneLog: RepairLog = { fields: [], layers: 0 };
  let maxRecent = 0;
  const lanes = list(raw.lanes).map((lane, index) => {
    const id = laneId(lane, index, taken);
    const projectName = str(lane.project);
    const pname = projectName.toLowerCase();
    let parent: ProjectView | undefined;
    if (!HUB_PROJECT_NAMES.includes(pname)) {
      parent = projects.find((p) => p.name.toLowerCase() === pname) ?? projects.find((p) => p.key.toLowerCase() === str(lane.key).toLowerCase());
    }
    maxRecent = Math.max(maxRecent, list(lane.recent).length);
    const view = laneView(lane, id, parent ? parent.id : 'hub', parent ? parent.name : projectName || 'Все проекты', laneLog);
    if (parent) {
      parent.laneIds.push(id);
      if (view.inIteration) parent.inIterationCount += 1;
    }

    // Contradictions worth telling the owner about (not fixed, only reported).
    const who = `${view.projectName} · ${view.laneName}`;
    if (view.status.key === 'idle' && /остановлен/i.test(view.waiting)) {
      notes.push(`${who}: состояние «ждёт», но табло пишет «${view.waiting}».`);
    }
    if (view.cap !== null && view.doneToday !== null && view.doneToday > view.cap) {
      notes.push(`${who}: сделано за сегодня ${view.doneToday} при дневном лимите ${view.cap} (счётчик лимита ${view.capUsed ?? '—'}).`);
    }
    if (view.status.key === 'limit' && view.cap !== null && view.capUsed !== null && view.capUsed < view.cap) {
      notes.push(`${who}: «лимит» при счётчике ${view.capUsed} из ${view.cap} — похоже на лимит провайдера, а не дневной.`);
    }
    return view;
  });
  if (laneLog.fields.length) {
    notes.push(
      `Результаты линий: ${laneLog.fields.length} ${plural(laneLog.fields.length, ['текст пришёл', 'текста пришли', 'текстов пришли'])} в той же повреждённой кодировке — восстановлены без потерь.`,
    );
  }
  const cutAlerts = [...list(raw.attention), ...list(raw.lanes).flatMap((l) => list(l.alerts))].filter(
    (a) => str(a.text).length >= BOARD_TEXT_LIMIT,
  ).length;
  if (cutAlerts) {
    notes.push(`${cutAlerts} ${plural(cutAlerts, ['текст тревоги обрезан', 'текста тревог обрезаны', 'текстов тревог обрезаны'])} табло на ${BOARD_TEXT_LIMIT} символах (обрыв помечен «…»).`);
  }
  if (lanes.length && maxRecent < RECENT_LIMIT) {
    notes.push(`Табло отдаёт не больше ${maxRecent} последних результатов на линию (в истории показано всё, что есть).`);
  }

  // Hub.
  const summary = raw.summary ?? {};
  const byStatus = STATUS_ORDER.map((key) => ({ key, label: STATUS_LABEL[key], count: lanes.filter((l) => l.status.key === key).length }));
  const working = num(summary.working);
  const derivedWorking = byStatus.find((s) => s.key === 'working')?.count ?? 0;
  if (working !== null && working !== derivedWorking) {
    notes.push(
      `Сводка табло считает паузу между итерациями как «ждут», а HOLD — как «остановлены»; на карте это «работает» и «нужна помощь». Поэтому в итерации ${working}, а «работает» — ${derivedWorking}.`,
    );
  }
  const ramFree = num(machine.ramFreeGB);
  const hub: HubView = {
    id: 'hub',
    title: projectKey ? 'Хаб проекта' : 'Vabes · архитектор',
    ramFreeGB: ramFree,
    ramTotalGB: num(machine.ramTotalGB),
    ramLow: ramFree !== null && ramFree < RAM_LOW_GB,
    cpu: num(machine.cpu),
    counts: { working, idle: num(summary.idle), stopped: num(summary.stopped) },
    summary: SUMMARY_LABELS.map(([field, label]) => ({ label, value: num((summary as Record<string, unknown>)[field]) })),
    byStatus,
    bottlenecks: list(raw.bottlenecks)
      .map((b): AlertView => ({ level: alertLevel(str(b.level)), text: str(b.text) }))
      .filter((b) => b.text),
    attention: list(raw.attention)
      .map((a) => ({ level: alertLevel(str(a.level)), text: markCut(str(a.text)), who: str(a.who) }))
      .filter((a) => a.text),
    release,
    slots: list(machine.slots).map((s, i) => ({ i: typeof s.i === 'number' ? s.i : i + 1, busy: s.busy === true })),
    laneIds: lanes.filter((l) => l.parentId === 'hub').map((l) => l.id),
    details: [
      ['версия табло', str(raw.version) || '—'],
      ['снимок сделан', str(raw.capturedAt) || '—'],
      ['выпуск (как пишет табло)', release || '—'],
      ['стенд', str(machine.stand) || '—'],
    ],
  };

  return { capturedAt, now, version: str(raw.version), hub, projects, lanes, dataNotes: notes };
}

/** Light structural check used before trusting a live response. */
export function looksLikeStatus(value: unknown): value is RawStatus {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return Array.isArray(v.lanes) && Array.isArray(v.projects);
}
