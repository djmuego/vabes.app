import { BREAK_ACTIONS, breakWorkPose, isBreakAction } from './groundCrewBreak.ts';

// Skin-independent ground motion channels. Only the host chooses world positions.
const TAU = Math.PI * 2;
export const clampUnit = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const wave = (t: number) => Math.sin(TAU * t);
const cycle = (t: number) => t - Math.floor(t);
const arc = (t: number) => Math.sin(Math.PI * clampUnit(t));
const ramp = (p: number, from: number, to: number) => clampUnit((p - from) / (to - from));

type Gait = {
  title: string;
  speed: number;
  step: number;
  stride: number;
  lift: number;
  sway: number;
  arms: number;
  tilt: number;
  crouch?: number;
  toe?: number;
  sync?: number;
  bounce?: number;
  duty?: number;
  hitch?: number;
  reverse?: boolean;
  guard?: number;
};

export const GAITS = {
  stroll:     { title: 'Обычный шаг',          speed: 73,  step: 23, stride: 13, lift: 9,  sway: 1.1, arms: 13, tilt: 2 },
  march:      { title: 'Строевой марш',        speed: 78,  step: 27, stride: 17, lift: 21, sway: 1.9, arms: 32, tilt: 0, toe: 11, duty: .54 },
  trot:       { title: 'Быстрая трусца',       speed: 115, step: 28, stride: 18, lift: 19, sway: 2.9, arms: 25, tilt: 8, bounce: 1.8, duty: .52 },
  tiptoe:     { title: 'На цыпочках',          speed: 54,  step: 20, stride: 10, lift: 13, sway: .7,  arms: 9, tilt: -2, toe: 29, duty: .7 },
  sneak:      { title: 'Крадётся',             speed: 44,  step: 25, stride: 19, lift: 5,  sway: .8,  arms: 5, tilt: 13, crouch: 3, duty: .76 },
  shuffle:    { title: 'Шаркает',              speed: 45,  step: 17, stride: 8,  lift: 3,  sway: 1.4, arms: 4, tilt: -5, toe: -13, hitch: .18 },
  backward:   { title: 'Пятится',              speed: 58,  step: 19, stride: 13, lift: 8,  sway: 1.5, arms: 23, tilt: -9, toe: -15, reverse: true },
  sidestep:   { title: 'Приставной шаг',       speed: 59,  step: 22, stride: 20, lift: 9,  sway: 1.7, arms: 8, tilt: -1, sync: .19, duty: .72 },
  skip:       { title: 'Шаг с подскоком',      speed: 81,  step: 36, stride: 16, lift: 17, sway: 1.4, arms: 23, tilt: 4, sync: .35, bounce: 4.8, hitch: .29 },
  bunny:      { title: 'Прыжки двумя ногами',  speed: 65,  step: 24, stride: 11, lift: 15, sway: .5,  arms: 27, tilt: 1, sync: .01, bounce: 5.6, duty: .42 },
  heavy:      { title: 'Несёт тяжёлый груз',   speed: 47,  step: 29, stride: 12, lift: 8,  sway: 2,   arms: 0, tilt: 11, crouch: 2.5, duty: .74 },
  sprint:     { title: 'Несётся по срочному делу', speed: 144, step: 34, stride: 22, lift: 23, sway: 2.4, arms: 37, tilt: 13, bounce: 2.7, duty: .49 },
  strut:      { title: 'Дефилирует',           speed: 60, step: 33, stride: 21, lift: 12, sway: 3.4, arms: 16, tilt: -10, toe: 9, hitch: .12 },
  rebound:    { title: 'Пружинистые шаги',     speed: 85, step: 28, stride: 14, lift: 24, sway: 1.8, arms: 29, tilt: 0, sync: .25, bounce: 6.2, duty: .47 },
  wobble:     { title: 'Балансирует',          speed: 49, step: 32, stride: 17, lift: 8, sway: 4.5, arms: 22, tilt: -2, sync: .68, hitch: .23 },
  heeltoe:    { title: 'С пятки на носок',     speed: 51, step: 27, stride: 14, lift: 6, sway: .65, arms: 7, tilt: 2, toe: -34, duty: .64 },
  escort:     { title: 'Бережёт хрупкий груз', speed: 39, step: 18, stride: 8, lift: 4, sway: .45, arms: 2, tilt: 7, crouch: 2, duty: .79 },
  boxer:      { title: 'Переминается в стойке',speed: 64, step: 17, stride: 12, lift: 16, sway: 2.2, arms: 6, tilt: 6, sync: .21, guard: 82, duty: .68 },
  lunge:      { title: 'Широкий шаг с рывком', speed: 91, step: 38, stride: 24, lift: 20, sway: 1.6, arms: 28, tilt: 17, hitch: .4, duty: .56 },
  stagger:    { title: 'Шатается с коробкой',  speed: 53,  step: 26, stride: 15, lift: 13, sway: 3.3, arms: 17, tilt: -4, sync: .64, hitch: .46 },
} as const satisfies Record<string, Gait>;
export type GaitId = keyof typeof GAITS;
export const GAIT_IDS = Object.keys(GAITS) as GaitId[];

export type Channels = Record<string, number>;
type Pose = { rig: Channels; bob: number; roll: number; squash: number; head: number; blink: number };
export const neutralPose: Pose = { rig: {}, bob: 0, roll: 0, squash: 0, head: 0, blink: 0 };

export function walkPose(id: GaitId, distance: number, facing: number, ease = 1): Pose {
  const gait: Gait = GAITS[id];
  const dir = facing < 0 ? -1 : 1;
  const amount = clampUnit(ease);
  const tick = distance / gait.step;
  const p = cycle(tick + (gait.hitch ?? 0) * wave(tick) / 3);
  const duty = gait.duty ?? .61;
  const rig: Channels = {};
  for (const [side, offset] of [['L', 0], ['R', gait.sync ?? .5]] as const) {
    const q = cycle(p + offset);
    const swing = ramp(q, duty, 1);
    const lifting = arc(swing);
    const stepX = q < duty ? mix(1, -1, q / duty) : mix(-1, 1, swing);
    rig['stride' + side] = stepX * gait.stride * dir * (gait.reverse ? -1 : 1) * amount;
    rig['footLift' + side] = lifting * gait.lift * amount;
    rig['foot' + side] = (lifting * 9 + (gait.toe ?? 0) * (q < duty ? q / duty : 1 - swing)) * dir * amount;
    rig['knee' + side] = lifting * 42 * amount;
    const guardSign = side === 'L' ? 1 : -1;
    rig['arm' + side] = (guardSign * (gait.guard ?? 0) - stepX * gait.arms * dir) * amount;
    rig['elbow' + side] = lifting * 9 * amount;
  }
  const swing = wave(p);
  const bounce = (gait.bounce ?? 0) * arc(ramp(p, duty * .78, 1));
  return {
    rig,
    bob: ((gait.crouch ?? 0) - Math.abs(swing) * gait.sway - bounce) * amount,
    roll: (gait.tilt * .25 + swing * gait.sway * 1.6) * dir * amount,
    squash: (gait.crouch ?? 0) * .017 * amount,
    head: ((gait.reverse ? -1 : 1) * gait.tilt + swing * gait.sway) * dir * amount,
    blink: 0,
  };
}

export type MachineId = 'excavator' | 'loader' | 'plateCompactor' | 'siteCrane' | 'concreteMixer' | 'tileStation' | 'roadRoller' | 'surveyRig' | 'pressureWasher' | 'siteLadder' | 'inspectionTractor' | 'cityBike' | 'gravelTruck';

export interface MachinePose {
  id: MachineId;
  phase: number;
  arm: number;
  linkage: number;
  bucket: number;
  travel: number;
  spin: number;
  material: number;
  cargo?: number;
}

type Interaction = {
  group: 'project' | 'peer';
  title: string;
  duration: number;
  tool: string;
  style: 'strike' | 'saw' | 'push' | 'turn' | 'place' | 'stretch' | 'scan' | 'brush' | 'tap' | 'carry' | 'wheel' | 'show' | 'clap' | 'pass' | 'throw' | 'duck' | 'bow' | 'dance' | 'point' | 'toast'
    | 'spar' | 'feint' | 'airkick' | 'mimic' | 'shoulderTap' | 'fistbump' | 'prankBox' | 'rockPaper' | 'raceFlag'
    | 'weld' | 'sweep' | 'bolt' | 'cable' | 'inspect'
    | 'prefab' | 'teamSaw' | 'teamBeam' | 'pairCode' | 'repairAssist' | 'siteShield' | 'liftModule' | 'syncWiring'
    | 'calibrateGate' | 'releaseLever' | 'patchPanel' | 'probeFoundation'
    | 'excavate' | 'loadAggregate' | 'compactRoad' | 'hoistGirder' | 'mixConcrete' | 'pourFoundation' | 'cutTile' | 'paintStencil' | 'checkLevel' | 'sprayWash' | 'rollAsphalt' | 'surveyTripod' | 'ladderWork' | 'tractorInspect' | 'sealJoint'
    | 'reprimand' | 'playBump' | 'shieldBuddy' | 'whoops' | 'bananaSlip' | 'rubberDuck' | 'tapeTrap' | 'secretHandshake' | 'break'
    | 'bananaToss' | 'whipCrack' | 'shareGingerbread' | 'teamCheer' | 'waterPlant' | 'prunePlant' | 'fertilizePlant' | 'cycleRide' | 'dumpGravel';
  carry?: boolean;
  manual?: boolean;
  paired?: boolean;
  team?: boolean;
  shared?: string;
  machine?: MachineId;
};


export const VIGNETTE_ACTIONS = {
  bananaToss:       { group: 'peer', title: 'Подбрасывают банан',         duration: 4.6, tool: 'bananaSnack',    style: 'bananaToss', manual: true, paired: true },
  whipCrack:        { group: 'peer', title: 'Щёлкает лентой в воздухе', duration: 3.3, tool: 'playWhip',       style: 'whipCrack', manual: true, paired: false },
  shareGingerbread: { group: 'peer', title: 'Делятся пряниками',        duration: 5.0, tool: 'gingerbreadTin', style: 'shareGingerbread', manual: true, paired: true },
  teamCheer:        { group: 'peer', title: 'Празднуют вместе',        duration: 3.8, tool: '',               style: 'teamCheer', manual: true, paired: true },
} as const satisfies Record<string, Interaction>;

export const GARDEN_ACTIONS = {
  waterPlant:     { group: 'project', title: 'Поливает грядку',       duration: 4.8, tool: 'waterCan',       style: 'waterPlant', manual: true },
  prunePlant:     { group: 'project', title: 'Подрезает побеги',      duration: 3.8, tool: 'pruningShears', style: 'prunePlant', manual: true },
  fertilizePlant: { group: 'project', title: 'Подкармливает растения', duration: 4.2, tool: 'plantFeed',     style: 'fertilizePlant', manual: true },
} as const satisfies Record<string, Interaction>;

export const GARDEN_PROJECT_ACTIONS = Object.keys(GARDEN_ACTIONS) as Array<keyof typeof GARDEN_ACTIONS>;

const waterCan = '<path d="M-8 -10v-7q13 -10 22 3M-14 -10q-14 -7 -12 4t13 12" fill="none" stroke="#b2ecd5" stroke-width="3"/><path d="M9 2l20 -13l5 5L13 12" fill="#71b2a1" stroke="#d9ffec" stroke-width="2"/><path d="M-17 -10h31l-4 23h-23z" fill="#37776d" stroke="#b2ecd5" stroke-width="2"/><path d="M-10 2h15" stroke="#88d9c3" stroke-width="3" stroke-linecap="round"/>';
const wateringDrops = '<g fill="#a7effb" stroke="#e4fdff" stroke-width="1"><path d="M33 3q-4 6 0 8q4 -2 0 -8zM42 8q-5 8 0 9q5 -1 0 -9zM39 21q-4 7 0 8q4 -1 0 -8zM48 19q-4 7 0 8q4 -1 0 -8z"/></g>';
const whipHandle = '<path d="M-12 3L1 -1" stroke="#eed0a6" stroke-width="6" stroke-linecap="round"/><path d="M-10 1l2 3m2 -4l2 3" stroke="#84516a" stroke-width="1.2"/>';
const gingerbread = '<path d="M-2 -15a7 7 0 0 1 8 10l9 5q3 3 0 6q-2 2 -9 -2l3 10q2 7 -4 8q-3 0 -6 -9q-2 8 -7 7q-5 -1 -2 -8l3 -8l-9 2q-5 -3 0 -7l9 -5a7 7 0 0 1 5 -9z" fill="#b66a40" stroke="#f3ca83" stroke-width="2"/><path d="M-5 -8h1m7 0h1M-4 -5q3 3 7 0M-2 1v1m0 4v1" fill="none" stroke="#fff1d2" stroke-width="1.8" stroke-linecap="round"/>';
const shearsHandles = '<path d="M-6 -3Q-13 -9 -20 -5q-4 3 2 7l11 3m1 -2q-9 2 -12 6q-2 4 2 5q4 1 12 -7" fill="none" stroke="#92d1a5" stroke-width="4" stroke-linecap="round"/>';
const fertilizerBag = '<path d="M-12 -15h24l-4 5q9 11 8 25q-11 7 -31 0q0 -15 7 -25z" fill="#c9a86d" stroke="#fce5b0" stroke-width="2"/><path d="M0 12q-11 -4 -8 -11q8 -1 8 8q1 -11 10 -11q2 8 -10 13" fill="#2f7b65" stroke="#235d57" stroke-width="1"/><path d="M-11 -12h22" stroke="#95734d" stroke-width="2"/>';
const plantFeedDrops = '<g fill="#ddc378"><circle cx="15" cy="6" r="2"/><circle cx="23" cy="10" r="2"/><circle cx="29" cy="15" r="1.7"/><circle cx="36" cy="23" r="1.5"/><circle cx="22" cy="27" r="1.7"/></g>';
const mirrorTool = (art: string) => '<g transform="scale(-1 1)">' + art + '</g>';

export const VIGNETTE_TOOL_ART: Readonly<Record<string, string>> = {
  bananaSnack: '<path d="M-17 -12l4 -1q4 15 26 12l4 -4l4 3q-2 9 -18 12q-17 2 -20 -18z" fill="#e9af43" stroke="#fff0a5" stroke-width="2.2"/><path d="M-13 -8q5 17 26 10M-16 -12l-3 -4" fill="none" stroke="#fff0a5" stroke-width="2" stroke-linecap="round"/>',
  playWhip: whipHandle + '<path d="M0 -1q22 -28 37 -11q9 10 -6 17q-13 4 -14 -7q0 -7 10 -8" fill="none" stroke="#f0a2bc" stroke-width="3" stroke-linecap="round"/>',
  playWhipLeft: mirrorTool(whipHandle + '<path d="M0 -1q22 -28 37 -11q9 10 -6 17q-13 4 -14 -7q0 -7 10 -8" fill="none" stroke="#f0a2bc" stroke-width="3" stroke-linecap="round"/>'),
  playWhipSnap: whipHandle + '<path d="M0 -1q18 -21 36 -12t18 -8m2 -1l4 -4m0 9l6 -1" fill="none" stroke="#f3a8be" stroke-width="3" stroke-linecap="round"/>',
  playWhipSnapLeft: mirrorTool(whipHandle + '<path d="M0 -1q18 -21 36 -12t18 -8m2 -1l4 -4m0 9l6 -1" fill="none" stroke="#f3a8be" stroke-width="3" stroke-linecap="round"/>'),
  gingerbread,
  gingerbreadTin: '<path d="M-23 -4h46l-5 17h-36z" fill="#7f3f41" stroke="#ffe5ab" stroke-width="2"/><ellipse cx="0" cy="-4" rx="23" ry="7" fill="#402d38" stroke="#ffe5ab" stroke-width="2"/><g transform="translate(-9 -9) rotate(-24) scale(.42)">' + gingerbread + '</g><g transform="translate(8 -9) rotate(18) scale(.42)">' + gingerbread + '</g><path d="M-8 10q8 -5 16 0" fill="none" stroke="#f5a4a0" stroke-width="2"/>',
  waterCan,
  waterCanLeft: mirrorTool(waterCan),
  waterCanPour: waterCan + wateringDrops,
  waterCanPourLeft: mirrorTool(waterCan + wateringDrops),
  pruningShears: shearsHandles + '<path d="M-6 3l27 -17q4 -2 1 3L6 5L-6 7l25 3q4 3 -1 4L-1 12z" fill="#d6e3e4" stroke="#6a97a2" stroke-width="1.6"/><circle cx="-2" cy="5" r="2.5" fill="#e6c477"/>',
  pruningShearsCut: shearsHandles + '<path d="M-6 3l28 -7q4 -1 1 3L5 9L-4 7z" fill="#d6e3e4" stroke="#6a97a2" stroke-width="1.6"/><circle cx="-2" cy="5" r="2.5" fill="#e6c477"/>',
  plantFeed: fertilizerBag,
  plantFeedPour: fertilizerBag + plantFeedDrops,
  plantFeedPourLeft: mirrorTool(fertilizerBag + plantFeedDrops),
};


export const ACTIONS = {
  ...BREAK_ACTIONS,
  ...VIGNETTE_ACTIONS,
  ...GARDEN_ACTIONS,
  hammer:    { group: 'project', title: 'Стучит молотком',   duration: 2.5, tool: 'hammer',    style: 'strike' },
  saw:       { group: 'project', title: 'Пилит доску',      duration: 2.6, tool: 'saw',       style: 'saw' },
  drill:     { group: 'project', title: 'Сверлит крепление',duration: 2.5, tool: 'drill',     style: 'push' },
  wrench:    { group: 'project', title: 'Подтягивает гайку',duration: 2.4, tool: 'wrench',    style: 'turn' },
  brick:     { group: 'project', title: 'Кладёт кирпич',    duration: 2.7, tool: 'brick',     style: 'place', carry: true },
  measure:   { group: 'project', title: 'Снимает размеры',  duration: 2.8, tool: 'ruler',     style: 'stretch' },
  scan:      { group: 'project', title: 'Проверяет кладку', duration: 2.5, tool: 'scanner',   style: 'scan' },
  paint:     { group: 'project', title: 'Красит фасад',     duration: 3.1, tool: 'roller',    style: 'brush' },
  test:      { group: 'project', title: 'Проверяет кнопку', duration: 2.3, tool: 'panel',     style: 'tap' },
  crate:     { group: 'project', title: 'Доставляет детали',duration: 2.8, tool: 'crate',     style: 'carry', carry: true },
  wheel:     { group: 'project', title: 'Везёт тачку',      duration: 3.0, tool: 'wheel',     style: 'wheel', carry: true },
  blueprint: { group: 'project', title: 'Сверяет чертёж',   duration: 2.9, tool: 'blueprint', style: 'show' },
  weld:      { group: 'project', title: 'Прихватывает стык', duration: 2.9, tool: 'torch',    style: 'weld' },
  sweep:     { group: 'project', title: 'Подметает площадку',duration: 3.1, tool: 'broom',    style: 'sweep' },
  bolt:      { group: 'project', title: 'Дожимает крепёж',   duration: 2.6, tool: 'ratchet',  style: 'bolt' },
  cable:     { group: 'project', title: 'Тянет кабель',      duration: 3.2, tool: 'coil',     style: 'cable', carry: true },
  inspect:   { group: 'project', title: 'Сверяет чек-лист',  duration: 2.8, tool: 'clipboard',style: 'inspect' },
  prefab:       { group: 'project', title: 'Запускают префабрикатор',      duration: 5.8, tool: 'prefabTablet', style: 'prefab', team: true, shared: 'prefabMachine' },
  teamSaw:      { group: 'project', title: 'Пилят балку вдвоём',          duration: 4.2, tool: '',             style: 'teamSaw', team: true, shared: 'crosscut' },
  teamBeam:     { group: 'project', title: 'Укладывают общую балку',      duration: 4.4, tool: '',             style: 'teamBeam', team: true, shared: 'beam' },
  pairCode:     { group: 'project', title: 'Пишут и проверяют код в паре', duration: 5.4, tool: '',             style: 'pairCode', team: true, shared: 'workstation' },
  calibrateGate: { group: 'project', title: 'Сверяют стык и шкалу', duration: 5.1, tool: 'tape', style: 'calibrateGate', team: true, shared: 'gateGauge', manual: true },
  releaseLever: { group: 'project', title: 'Дают сигнал и тянут рычаг', duration: 5.6, tool: '', style: 'releaseLever', team: true, shared: 'launchLever', manual: true },
  patchPanel: { group: 'project', title: 'Меняет модуль и проверяет панель', duration: 4.6, tool: 'module', style: 'patchPanel', manual: true },
  probeFoundation: { group: 'project', title: 'Простукивает основание и сверяет замер', duration: 4.3, tool: 'hammer', style: 'probeFoundation', manual: true },
  repairAssist: { group: 'project', title: 'Чинят узел при свете фонаря', duration: 4.6, tool: 'ratchet',      style: 'repairAssist', team: true },
  siteShield:   { group: 'project', title: 'Прикрывают напарника щитом',  duration: 4.5, tool: 'torch',        style: 'siteShield', team: true },
  liftModule:   { group: 'project', title: 'Впятером ставят модуль',      duration: 6.2, tool: '',             style: 'liftModule', team: true, shared: 'module' },
  syncWiring:   { group: 'project', title: 'Подключают кабель вдвоём',    duration: 4.8, tool: 'coil',         style: 'syncWiring', team: true, carry: true },
  excavate:       { group: 'project', title: 'Копает котлован экскаватором', duration: 5.8, tool: 'machineRadio', style: 'excavate', machine: 'excavator' },
  loadAggregate:  { group: 'project', title: 'Подвозит щебень погрузчиком', duration: 5.4, tool: 'machineRadio', style: 'loadAggregate', machine: 'loader' },
  compactRoad:    { group: 'project', title: 'Уплотняет площадку виброплитой', duration: 4.7, tool: '', style: 'compactRoad', machine: 'plateCompactor' },
  hoistGirder:    { group: 'project', title: 'Подают балку краном', duration: 5.9, tool: 'machineRadio', style: 'hoistGirder', machine: 'siteCrane', team: true },
  mixConcrete:    { group: 'project', title: 'Замешивает бетон', duration: 5, tool: 'mixBag', style: 'mixConcrete', machine: 'concreteMixer' },
  pourFoundation: { group: 'project', title: 'Заливают фундамент вдвоём', duration: 5.6, tool: '', style: 'pourFoundation', machine: 'concreteMixer', team: true },
  cutTile:        { group: 'project', title: 'Режет плитку на станке', duration: 4.4, tool: '', style: 'cutTile', machine: 'tileStation' },
  paintStencil:   { group: 'project', title: 'Красит через трафарет', duration: 3.8, tool: 'stencilPlate', style: 'paintStencil' },
  checkLevel:     { group: 'project', title: 'Проверяет горизонт уровнем', duration: 3.9, tool: 'spiritLevel', style: 'checkLevel' },
  sprayWash:      { group: 'project', title: 'Отмывает площадку аппаратом', duration: 4.7, tool: 'washLance', style: 'sprayWash', machine: 'pressureWasher' },
  rollAsphalt:    { group: 'project', title: 'Проходит катком по асфальту', duration: 5.2, tool: 'machineRadio', style: 'rollAsphalt', machine: 'roadRoller' },
  surveyTripod:   { group: 'project', title: 'Выставляет лазерный нивелир', duration: 4.5, tool: 'surveyRod', style: 'surveyTripod', machine: 'surveyRig' },
  ladderWork:     { group: 'project', title: 'Ставит лестницу, поднимается и роняет её', duration: 7.2, tool: 'ladderKit', style: 'ladderWork', machine: 'siteLadder', carry: true },
  cycleRide:      { group: 'peer', title: 'Едет на велосипеде', duration: 1.55, tool: '', style: 'cycleRide', machine: 'cityBike', manual: true },
  dumpGravel:     { group: 'project', title: 'Привозит и выгружает щебень', duration: 4.8, tool: '', style: 'dumpGravel', machine: 'gravelTruck', manual: true },
  tractorInspect: { group: 'project', title: 'Подъезжает на инспекционном тракторе', duration: 5.2, tool: 'machineRadio', style: 'tractorInspect', machine: 'inspectionTractor' },
  sealJoint:      { group: 'project', title: 'Герметизирует стык', duration: 3.8, tool: 'caulkGun', style: 'sealJoint' },
  highfive:  { group: 'peer', title: 'Даёт пять',          duration: 1.8, tool: '',          style: 'clap' },
  handoff:   { group: 'peer', title: 'Передаёт коробку',    duration: 2.6, tool: 'crate',     style: 'pass', carry: true },
  snowball:  { group: 'peer', title: 'Кидает снежок',       duration: 2.4, tool: 'snow',      style: 'throw' },
  dodge:     { group: 'peer', title: 'Дурачится и ныряет',  duration: 2.4, tool: '',          style: 'duck' },
  bow:       { group: 'peer', title: 'Кланяется напарнику',duration: 2.5, tool: '',          style: 'bow' },
  dance:     { group: 'peer', title: 'Танцует с напарником',duration: 3.4,tool: '',          style: 'dance' },
  point:     { group: 'peer', title: 'Показывает дорогу',   duration: 2.4, tool: '',          style: 'point' },
  toast:     { group: 'peer', title: 'Чокается кружкой',    duration: 2.5, tool: 'mug',       style: 'toast' },
  spar:        { group: 'peer', title: 'Спарринг в перчатках', duration: 3.8, tool: 'glove', style: 'spar' },
  feint:       { group: 'peer', title: 'Финт и уклон',         duration: 3.1, tool: '',      style: 'feint' },
  airkick:     { group: 'peer', title: 'Тренирует удар ногой', duration: 3.3, tool: '',      style: 'airkick' },
  mimic:       { group: 'peer', title: 'Передразнивает',       duration: 3.5, tool: '',      style: 'mimic' },
  shoulderTap: { group: 'peer', title: 'Хлопает по плечу',      duration: 3.1, tool: '',      style: 'shoulderTap' },
  fistbump:    { group: 'peer', title: 'Стукается кулачками',   duration: 2.4, tool: '',      style: 'fistbump' },
  prankBox:    { group: 'peer', title: 'Открывает коробку с сюрпризом', duration: 3.5, tool: 'crate', style: 'prankBox' },
  rockPaper:   { group: 'peer', title: 'Камень, ножницы, бумага', duration: 3.4, tool: '',    style: 'rockPaper' },
  raceFlag:    { group: 'peer', title: 'Даёт старт шуточному забегу', duration: 3, tool: 'flag', style: 'raceFlag' },
  reprimand:       { group: 'peer', title: 'Читает шуточную нотацию',    duration: 4.0, tool: '',            style: 'reprimand' },
  playBump:        { group: 'peer', title: 'Подталкивает в шутку',       duration: 3.3, tool: '',            style: 'playBump' },
  shieldBuddy:     { group: 'peer', title: 'Прикрывает друга',         duration: 3.8, tool: 'shield',      style: 'shieldBuddy' },
  whoops:          { group: 'peer', title: 'Ловит улетающую каску',     duration: 3.8, tool: 'hardhat',     style: 'whoops' },
  bananaSlip:      { group: 'peer', title: 'Скользит на кожуре',        duration: 3.5, tool: 'banana',      style: 'bananaSlip' },
  rubberDuck:      { group: 'peer', title: 'Спрашивает утку о баге',    duration: 4.4, tool: 'duck',        style: 'rubberDuck' },
  tapeTrap:        { group: 'peer', title: 'Запутался в рулетке',       duration: 4.0, tool: 'tape',        style: 'tapeTrap' },
  secretHandshake: { group: 'peer', title: 'Тайное рукопожатие',        duration: 3.5, tool: '',            style: 'secretHandshake' },
} as const satisfies Record<string, Interaction>;
export type ActionId = keyof typeof ACTIONS;
export const ACTION_IDS = Object.keys(ACTIONS) as ActionId[];
const automaticAction = (id: ActionId) => !(ACTIONS[id] as Interaction).manual;
export const PROJECT_ACTIONS = ACTION_IDS.filter(id => ACTIONS[id].group === 'project' && automaticAction(id));
const isTeamProject = (id: ActionId) => (ACTIONS[id] as Interaction).team === true;
export const TEAM_PROJECT_ACTIONS = PROJECT_ACTIONS.filter(isTeamProject);
export const SOLO_PROJECT_ACTIONS = PROJECT_ACTIONS.filter(id => !isTeamProject(id));
export const MACHINE_PROJECT_ACTIONS = PROJECT_ACTIONS.filter(id => (ACTIONS[id] as Interaction).machine !== undefined);
export const VEHICLE_PROJECT_ACTIONS: readonly ActionId[] = ['tractorInspect'];
export const PEER_ACTIONS = ACTION_IDS.filter(id => ACTIONS[id].group === 'peer' && automaticAction(id));

export type WorkPose = Pose & {
  tool: string;
  angle: number;
  impact: number;
  airborne: number;
  shiftX?: number;
  sharedTool?: string;
  machine?: MachinePose;
};
const taps = (p: number, count: number) => Math.pow(Math.max(0, wave(p * count - .16)), 3);
const beat = (t: number, center: number, radius: number) => arc(ramp(t, center - radius, center + radius)) ** 2;

export function workPose(id: ActionId, progress: number, facing: number, partner = false): WorkPose {
  if (isBreakAction(id)) return breakWorkPose(id, progress, facing, partner);
  const action: Interaction = ACTIONS[id];
  const p = clampUnit(progress);
  const dir = facing < 0 ? -1 : 1;
  const acting = Math.min(ramp(p, .01, .17), 1 - ramp(p, .8, .99));
  const t = ramp(p, .16, .85);
  const hand = dir > 0 ? 'R' : 'L';
  const other = dir > 0 ? 'L' : 'R';
  const pose: WorkPose = { ...neutralPose, rig: {}, tool: action.tool, angle: 0, impact: 0, airborne: 0 };
  const stroke = (height: number, reach: number, elbow = 0) => {
    pose.rig['arm' + hand] = -dir * height * acting;
    pose.rig['reach' + hand] = reach * acting;
    pose.rig['elbow' + hand] = dir * elbow * acting;
  };
  const both = (height: number, reach: number) => {
    const grip = (45 + height * .32) * acting;
    pose.rig.armL = -grip;
    pose.rig.armR = grip;
    pose.rig['reach' + hand] = reach * acting;
    pose.rig['reach' + other] = reach * acting;
  };
  const guard = (reach = .11) => {
    stroke(108, reach, 65);
    pose.rig['arm' + other] = dir * 72 * acting;
    pose.rig['elbow' + other] = -dir * 53 * acting;
  };
  const useMachine = (parts: Partial<Omit<MachinePose, 'id' | 'phase'>>) => {
    if (!action.machine) return;
    const model = { arm: 0, linkage: 0, bucket: 0, travel: 0, spin: 0, material: 0, ...parts };
    pose.machine = {
      id: action.machine,
      phase: t,
      arm: model.arm * acting,
      linkage: model.linkage * acting,
      bucket: model.bucket * acting,
      travel: model.travel * acting,
      spin: model.spin,
      material: clampUnit(model.material * acting),
      ...(model.cargo === undefined ? {} : { cargo: clampUnit(model.cargo) }),
    };
  };
  const swing = wave(t * 3);
  switch (action.style) {
    case 'strike': { const hit = taps(t, 3); stroke(74 - 65 * hit, .28, 16); pose.angle = -dir * (32 - 61 * hit); pose.bob = hit * 2.6; pose.impact = hit; break; }
    case 'saw': stroke(28 + 7 * swing, .34 + .15 * swing); pose.roll = swing * 4; pose.angle = 72 * dir; pose.impact = taps(t, 3) * .65; break;
    case 'push': stroke(46, .14 + .35 * arc(t)); pose.angle = 78 * dir; pose.roll = wave(t * 11) * 2.6; pose.impact = taps(t, 9) * .7; break;
    case 'turn': stroke(39 + swing * 14, .28, 12); pose.angle = dir * (42 + 49 * swing); pose.head = -swing * 8; pose.impact = taps(t, 3) * .55; break;
    case 'place': both(41 - 34 * t, .18); pose.bob = arc(t) * 7; pose.squash = .1 * arc(t); pose.impact = taps(t, 1); break;
    case 'stretch': both(49, .5 * arc(t)); pose.angle = 91 * dir; pose.head = 11 * dir * wave(t); break;
    case 'scan': stroke(53 + 22 * wave(t), .33); pose.angle = dir * wave(t) * 24; pose.head = 13 * wave(t) * dir; pose.impact = taps(t, 2) * .8; break;
    case 'brush': stroke(66 + 30 * wave(t * 2), .3); pose.angle = wave(t * 2) * 14; pose.impact = taps(t, 2) * .6; break;
    case 'tap': { const hit = taps(t, 3); stroke(52 - hit * 12, .22 + hit * .28); pose.head = 8 * hit * dir; pose.impact = hit; break; }
    case 'carry': both(41 - 30 * arc(t), .15); pose.bob = 7 * arc(t); pose.head = 8 * dir; pose.impact = taps(t, 1); break;
    case 'wheel': both(25 + wave(t) * 17, .37); pose.angle = dir * (10 + arc(t) * 25); pose.roll = arc(t) * 9 * dir; pose.impact = taps(t, 1); break;
    case 'show': both(50, .2); pose.head = (10 + wave(t * 2) * 6) * dir; pose.angle = 20 * wave(t); pose.blink = Math.max(0, wave(t * 2) - .81) * 5; break;
    case 'weld': {
      const flash = beat(t, .34, .17) + beat(t, .73, .18);
      stroke(69 + swing * 8, .36, 18);
      pose.angle = dir * (59 + swing * 9);
      pose.impact = .78 * flash;
      pose.bob = 2 + 1.5 * flash;
      pose.blink = .36 * flash;
      break;
    }
    case 'sweep':
      stroke(38 + swing * 25, .24, 18);
      pose.angle = dir * (134 + swing * 31);
      pose.roll = swing * 7 * dir;
      pose.shiftX = swing * 3 * dir;
      pose.impact = taps(t, 3) * .48;
      break;
    case 'bolt': {
      const turn = taps(t, 4);
      stroke(72 - turn * 14, .35, 36 - turn * 24);
      pose.angle = dir * (59 + turn * 47);
      pose.roll = dir * (5 - turn * 9);
      pose.impact = turn * .6;
      break;
    }
    case 'cable': {
      const tug = beat(t, .44, .2) + beat(t, .76, .16);
      both(57 - tug * 22, .16 + tug * .29);
      pose.angle = -dir * 17 * tug;
      pose.shiftX = -dir * 5 * tug;
      pose.roll = -dir * 8 * tug;
      pose.rig['stride' + other] = -dir * 12 * tug;
      pose.impact = beat(t, .9, .1) * .7;
      break;
    }
    case 'inspect':
      stroke(80, .22, 48);
      pose.rig['arm' + other] = dir * (30 + 22 * taps(t, 2)) * acting;
      pose.angle = -dir * 16;
      pose.head = (8 + 6 * wave(t * 2)) * dir;
      pose.blink = beat(t, .73, .18) * .85;
      break;
    case 'excavate': {
      const dig = beat(t, .28, .21);
      const lift = ramp(t, .31, .53) * (1 - ramp(t, .78, .99));
      const dump = beat(t, .73, .17);
      useMachine({ arm: 21 * dig - 34 * lift, linkage: -31 * dig + 19 * lift, bucket: 40 * lift - 86 * dump, travel: -5 * arc(t), spin: 50 * t, material: .62 * dig + .88 * dump });
      stroke(70 + 18 * lift, .25 + .24 * dig, 39);
      pose.head = dir * (13 * dig - 18 * lift + 9 * dump);
      pose.impact = .5 * dump;
      break;
    }
    case 'loadAggregate': {
      const scoop = beat(t, .22, .19);
      const shuttle = wave(t - .2) * arc(t);
      const lift = ramp(t, .24, .45) * (1 - ramp(t, .84, .98));
      const dump = beat(t, .67, .17);
      useMachine({ arm: 11 * scoop - 24 * lift, bucket: 10 * lift + 70 * dump, travel: 21 * shuttle, spin: 350 * shuttle, material: .43 * scoop + dump });
      stroke(64 + 25 * dump, .2 + .28 * scoop, 26);
      pose.roll = -dir * 10 * shuttle;
      pose.shiftX = -dir * 4 * shuttle;
      pose.impact = .38 * dump;
      break;
    }
    case 'compactRoad': {
      const move = wave(t * 1.65 - .18) * arc(t);
      const buzz = Math.abs(wave(t * 15));
      useMachine({ arm: 4 * wave(t * 11), travel: 15 * move, bucket: 3 * buzz, material: .48 * buzz });
      both(53 + 13 * move, .26 + .14 * buzz);
      pose.bob = 3.2 * buzz;
      pose.roll = dir * (10 * move + 2 * wave(t * 13));
      pose.rig['stride' + other] = -dir * 13 * move;
      pose.impact = .27 * buzz;
      break;
    }
    case 'hoistGirder': {
      const raise = ramp(t, .12, .39) * (1 - ramp(t, .75, .96));
      const swivel = ramp(t, .35, .74) * (1 - ramp(t, .88, 1));
      const signal = beat(t, .26, .17) + beat(t, .81, .15);
      useMachine({ arm: -19 * raise + 16 * swivel, linkage: -8 * swivel, bucket: 22 * raise, travel: -5 * swivel, material: beat(t, .91, .09) });
      pose.tool = partner ? 'signalPaddle' : 'machineRadio';
      stroke(partner ? 72 + 47 * signal : 67 + 16 * raise, partner ? .3 + .35 * signal : .23, 43);
      pose.head = dir * (partner ? -21 * raise : 10 * swivel);
      pose.roll = -dir * (partner ? 8 : 4) * signal;
      pose.impact = partner ? 0 : .55 * beat(t, .91, .09);
      break;
    }
    case 'mixConcrete': {
      const feed = beat(t, .25, .19);
      const run = ramp(t, .3, .54);
      useMachine({ arm: -12 * feed, spin: 700 * t * (.4 + .6 * run), material: .65 * feed + .19 * run });
      pose.tool = t < .39 ? 'mixBag' : 'batchCard';
      both(58 + 39 * feed, .16 + .29 * feed);
      pose.bob = -5 * feed + 1.8 * taps(t, 3);
      pose.angle = -dir * 57 * feed;
      pose.blink = .5 * feed;
      break;
    }
    case 'pourFoundation': {
      const tip = ramp(t, .22, .44) * (1 - ramp(t, .79, .99));
      const rake = wave(t * 3) * tip;
      useMachine({ arm: 24 * tip, bucket: 14 * tip, spin: 440 * t, material: tip });
      pose.tool = partner ? 'screedRake' : 'mixLever';
      if (partner) {
        both(48 + 22 * rake, .23 + .2 * tip);
        pose.angle = dir * (12 + 31 * rake);
        pose.roll = dir * 11 * rake;
      } else {
        stroke(65 - 19 * tip, .26 + .28 * tip, 29);
        pose.head = dir * 10 * tip;
        pose.bob = 4 * tip;
      }
      pose.impact = .35 * beat(t, .87, .12);
      break;
    }
    case 'cutTile': {
      const cut = ramp(t, .17, .44) * (1 - ramp(t, .78, .96));
      const feed = ramp(t, .25, .8);
      useMachine({ arm: 27 * cut, linkage: -15 * feed, spin: 1080 * t, material: cut * (.48 + .52 * taps(t, 8)) });
      both(66 + cut * 17, .22 + .35 * feed);
      pose.roll = dir * 10 * feed;
      pose.bob = 5 * cut;
      pose.impact = .35 * cut * taps(t, 4);
      break;
    }
    case 'paintStencil': {
      const align = beat(t, .2, .19);
      const coat = beat(t, .56, .24);
      const reveal = beat(t, .83, .13);
      both(65 + 20 * coat, .16 + .35 * coat);
      pose.tool = t > .4 && t < .67 ? 'sprayStencil' : 'stencilPlate';
      pose.angle = dir * (14 * align + 20 * wave(t * 5) * coat - 35 * reveal);
      pose.head = dir * (9 * align - 13 * reveal);
      pose.bob = -5 * reveal;
      pose.impact = .53 * coat * taps(t, 6);
      break;
    }
    case 'checkLevel': {
      const align = wave(t * 2.6) * (1 - ramp(t, .48, .73));
      const check = beat(t, .71, .21);
      both(74, .21 + .09 * check);
      pose.angle = dir * 43 * align;
      pose.head = dir * (18 * align + 8 * check);
      pose.roll = -dir * 9 * align;
      pose.blink = .58 * check;
      pose.impact = .37 * beat(t, .9, .1);
      break;
    }
    case 'sprayWash': {
      const spray = ramp(t, .14, .31) * (1 - ramp(t, .75, .96));
      const sweep = wave(t * 3.5) * spray;
      useMachine({ arm: 13 * sweep, bucket: 12 * sweep, spin: 190 * t, material: spray * (.56 + .44 * taps(t, 7)) });
      stroke(82 + 26 * sweep, .29 + .24 * spray, 32);
      pose.angle = -dir * (33 + 17 * sweep);
      pose.roll = -dir * 8 * sweep;
      pose.shiftX = -dir * 4 * spray;
      pose.impact = .41 * spray * taps(t, 5);
      break;
    }
    case 'rollAsphalt': {
      const pass = wave(t * 1.37 - .13) * arc(t);
      const settle = beat(t, .82, .17);
      useMachine({ arm: 3 * wave(t * 12), travel: 22 * pass, spin: 485 * pass, material: .33 * Math.abs(wave(t * 7)) + .4 * settle });
      stroke(56 + 31 * settle, .23, 37);
      pose.bob = 2.7 * Math.abs(wave(t * 9));
      pose.roll = dir * 9 * pass;
      pose.head = -dir * 10 * pass;
      break;
    }
    case 'surveyTripod': {
      const scan = ramp(t, .16, .74);
      const lock = beat(t, .79, .18);
      const aim = wave(t * 2.7) * (1 - lock);
      useMachine({ arm: 13 * aim, bucket: 5 * aim, spin: 45 * scan, material: .48 + .49 * lock });
      stroke(54 + 31 * lock, .13 + .16 * lock, 39);
      pose.angle = dir * (12 * aim - 23 * lock);
      pose.head = dir * (16 * aim + 6 * lock);
      pose.impact = .43 * lock;
      break;
    }
    case 'ladderWork': {
      const place = ramp(t, .04, .25);
      const climb = ramp(t, .24, .52) * (1 - ramp(t, .59, .79));
      const step = wave(t * 7);
      const stepping = arc(ramp(t, .22, .79));
      const fall = ramp(t, .77, .97) ** 1.6;
      const startle = beat(t, .88, .105);
      const tilt = -68 * (1 - place) - 83 * fall;
      useMachine({ material: beat(t, .97, .085) });
      if (pose.machine) pose.machine.arm = tilt;
      pose.tool = t < .05 ? 'ladderKit' : '';
      stroke(57 + 56 * climb + 19 * step * stepping + 20 * startle, .18 + .34 * place, 54);
      pose.rig['arm' + other] = dir * (59 + 47 * climb - 22 * step * stepping + 31 * startle) * acting;
      pose.rig['footLift' + hand] = Math.max(0, step) * 24 * stepping;
      pose.rig['footLift' + other] = Math.max(0, -step) * 24 * stepping;
      pose.rig['knee' + hand] = 14 * climb + Math.max(0, step) * 54 * stepping;
      pose.rig['knee' + other] = 14 * climb + Math.max(0, -step) * 54 * stepping;
      pose.bob = -31 * climb - 2 * stepping * Math.abs(step) - 6 * startle;
      pose.shiftX = dir * (8 * climb - 9 * startle);
      pose.head = dir * (-14 * climb + 16 * startle);
      pose.impact = .63 * beat(t, .97, .085);
      break;
    }
    case 'cycleRide': {
      const brake = 1-ramp(t,.06,.5);
      useMachine({spin:210*brake});
      both(46+brake*12,.17);
      pose.bob = -9*brake;
      pose.head = dir * 12 * beat(t,.7,.24);
      pose.rig['footLift'+other] = 13 * brake;
      break;
    }
    case 'dumpGravel': {
      const tip = ramp(t,.17,.45)*(1-ramp(t,.73,.97));
      const cascade = beat(t,.58,.25);
      useMachine({bucket:-34*tip,material:cascade*.72,spin:0,cargo:1-ramp(t,.4,.75)});
      stroke(66+23*tip,.22+.12*cascade,42);
      pose.head = -dir * (9 + 14*cascade);
      pose.impact = .52*cascade;
      pose.shiftX = dir*6*tip;
      break;
    }
    case 'tractorInspect': {
      const brake = 1 - ramp(t, .03, .24);
      const parked = ramp(t, .18, .42);
      const scan = beat(t, .61, .24);
      useMachine({ arm: 15 * scan, travel: -11 * brake, spin: 65 * (1 - brake), material: .83 * scan });
      stroke(65 + 27 * scan, .23 + .18 * scan, 43);
      pose.tool = t > .41 ? 'clipboard' : 'machineRadio';
      pose.rig['arm' + other] = dir * (69 - 31 * parked + 16 * taps(t, 2)) * acting;
      pose.bob = -11 * (1 - parked);
      pose.shiftX = dir * 9 * parked;
      pose.head = -dir * (9 * brake - 19 * scan);
      pose.impact = .44 * beat(t, .81, .11);
      break;
    }
    case 'sealJoint': {
      const bead = ramp(t, .15, .73);
      const squeeze = taps(t, 4);
      const clean = beat(t, .82, .14);
      stroke(57 + 30 * bead - 17 * clean, .22 + .3 * squeeze, 51 - 24 * bead);
      pose.rig['arm' + other] = dir * (49 + 32 * bead) * acting;
      pose.tool = t > .74 ? 'jointScraper' : 'caulkGun';
      pose.angle = -dir * (59 - 31 * bead + 22 * clean);
      pose.head = dir * (7 + 19 * bead - 17 * clean);
      pose.shiftX = dir * (3 * bead - 2 * clean);
      pose.impact = .51 * squeeze * (1 - clean);
      break;
    }
    case 'prefab': {
      const press = beat(t, .28, .13);
      const form = ramp(t, .36, .68);
      const pop = beat(t, .7, .17);
      pose.sharedTool = action.shared;
      pose.tool = partner ? (t > .71 ? 'module' : '') : 'prefabTablet';
      if (partner) {
        both(49 + form * 52, .14 + form * .31);
        pose.bob = 4 * (1 - form) - 5 * pop;
        pose.head = -dir * (9 + 13 * pop);
      } else {
        stroke(71 + press * 29, .23 + press * .36, 29);
        pose.rig['arm' + other] = dir * (51 + 27 * pop) * acting;
        pose.blink = .5 * pop;
        pose.head = dir * (7 * press - 12 * pop);
        pose.impact = .7 * press + .8 * pop;
      }
      break;
    }
    case 'teamSaw': {
      const pull = wave(t * 4) * (partner ? -1 : 1);
      pose.sharedTool = action.shared;
      stroke(62 + 18 * pull, .34 + .27 * pull, 35 - pull * 27);
      pose.rig['arm' + other] = dir * (47 + 10 * pull) * acting;
      pose.rig['stride' + other] = -dir * 10 * pull;
      pose.shiftX = dir * 4.4 * pull;
      pose.roll = dir * 9 * pull;
      pose.impact = partner ? 0 : taps(t, 4) * .68;
      break;
    }
    case 'teamBeam': {
      const rise = ramp(t, .18, .41) * (1 - ramp(t, .68, .92));
      const set = beat(t, .88, .11);
      pose.sharedTool = action.shared;
      stroke(60 + 35 * rise, .32 + .25 * rise, 29);
      pose.rig['arm' + other] = dir * (50 + 19 * rise) * acting;
      pose.bob = 5 * set - 7 * rise;
      pose.squash = .09 * set;
      pose.head = dir * (9 + (partner ? -10 : 12) * rise);
      pose.impact = partner ? 0 : .7 * set;
      break;
    }
    case 'pairCode': {
      const type = t < .66 ? taps(t / .66, 7) : 0;
      const review = beat(t, .77, .18);
      pose.sharedTool = action.shared;
      pose.tool = partner && t > .38 ? 'diagnostic' : '';
      if (partner) {
        stroke(65 + 31 * review, .18 + .46 * review, 42 - 28 * review);
        pose.head = dir * (17 * review - 5);
        pose.bob = -4 * beat(t, .9, .09);
      } else {
        stroke(69 - type * 17, .27 + type * .2, 39);
        pose.rig['arm' + other] = dir * (69 - 16 * taps(t + .065, 8)) * acting;
        pose.bob = 2 * type;
        pose.impact = .43 * review;
      }
      break;
    }
    case 'calibrateGate': {
      const extend = ramp(t,.12,.44) * (1 - ramp(t,.73,.97));
      const confirm = beat(t,.76,.16);
      if (partner) {
        pose.tool = 'diagnostic';
        stroke(72 + 26 * confirm,.26 + .16 * confirm,50);
        pose.head = dir * (16 - 24 * confirm);
        pose.bob = 4 * extend - 3 * confirm;
      } else {
        pose.sharedTool = action.shared;
        stroke(45 + 19 * extend,.18 + .47 * extend,20);
        pose.angle = -dir * 73;
        pose.shiftX = dir * 4 * extend;
        pose.impact = confirm * .45;
      }
      break;
    }
    case 'releaseLever': {
      const pull = ramp(t,.46,.65) * (1 - ramp(t,.83,.99));
      const signal = beat(t,.31,.19);
      if (partner) {
        pose.tool = 'machineRadio';
        stroke(90 + 36 * signal,.24 - .15 * signal,61);
        pose.rig['arm' + other] = dir * (30 + 112 * beat(t,.46,.16)) * acting;
        pose.head = -dir * 12 * signal;
      } else {
        pose.sharedTool = action.shared;
        stroke(73 - 37 * pull,.55 - .24 * pull,22 + 22 * pull);
        pose.roll = -dir * 12 * pull;
        pose.angle = -dir * 19 * pull;
        pose.bob = 4 * pull - 3 * beat(t,.72,.13);
        pose.impact = beat(t,.68,.13) * .87;
      }
      break;
    }
    case 'patchPanel': {
      const seat = beat(t,.36,.23);
      const check = beat(t,.81,.15);
      pose.tool = t < .59 ? 'module' : 'diagnostic';
      stroke(53 + 27 * seat + 17 * check,.22 + .39 * seat,36);
      pose.rig['arm' + other] = dir * (31 + 30 * seat - 9 * check) * acting;
      pose.angle = dir * (33 - 26 * check);
      pose.head = dir * (12 * seat - 20 * check);
      pose.impact = beat(t,.48,.08) * .69 + check * .28;
      break;
    }
    case 'probeFoundation': {
      const tap = beat(t,.27,.07) + beat(t,.43,.07);
      const listen = beat(t,.57,.13);
      const read = ramp(t,.68,.86);
      pose.tool = t < .67 ? 'hammer' : 'tape';
      stroke(49 - 28 * tap + 25 * read,.28 + .19 * read,21);
      pose.angle = dir * (55 + 28 * tap + 11 * read);
      pose.bob = 6 * listen + 3 * tap;
      pose.head = -dir * (18 * listen - 9 * read);
      pose.impact = .63 * tap;
      break;
    }
    case 'repairAssist': {
      const tighten = taps(t, 4);
      const ready = beat(t, .84, .13);
      pose.tool = partner ? (t < .69 ? 'flashlight' : 'wrench') : 'ratchet';
      stroke(partner ? 90 - 22 * ready : 72 - 18 * tighten, partner ? .43 : .28 + .25 * tighten, 36);
      pose.angle = dir * (partner ? 82 - ready * 33 : 55 + tighten * 32);
      pose.bob = partner ? 1.8 * ready : 4 * tighten;
      pose.head = dir * (partner ? 7 + 16 * ready : -8 * tighten);
      pose.impact = partner ? 0 : .54 * tighten;
      break;
    }
    case 'siteShield': {
      const burst = beat(t, .37, .12) + beat(t, .66, .14);
      pose.tool = partner ? 'shield' : 'torch';
      stroke(partner ? 102 + 22 * burst : 74 + 9 * swing, .34 + burst * .17, 31);
      pose.bob = partner ? 5 * burst : 2.5 * burst;
      pose.squash = partner ? .09 * burst : .03;
      pose.roll = -dir * (partner ? 12 : 5) * burst;
      pose.shiftX = -dir * (partner ? 4 : 1.5) * burst;
      pose.angle = dir * (partner ? 7 - burst * 13 : 57 + burst * 7);
      pose.impact = partner ? .42 * burst : .88 * burst;
      break;
    }
    case 'liftModule': {
      const signal = beat(t, .13, .13);
      const brace = beat(t, .28, .18);
      const raise = ramp(t, .29, .5) * (1 - ramp(t, .7, .88));
      const settle = beat(t, .88, .11);
      pose.sharedTool = action.shared;
      both(37 + raise * 139, .16 + .35 * raise);
      if (!partner) {
        stroke(55 + 83 * signal + 55 * raise, .18 + .42 * raise, 26);
        pose.head = -dir * 17 * signal;
        pose.impact = .9 * settle;
      } else {
        pose.head = dir * (9 * brace - 14 * raise);
      }
      pose.bob = 8 * brace - 9 * raise + 4 * settle;
      pose.squash = .15 * brace + .06 * settle;
      pose.shiftX = dir * (3 * raise - 2 * brace);
      pose.blink = .64 * settle;
      break;
    }
    case 'syncWiring': {
      const pull = beat(t, .31, .19) + beat(t, .58, .18);
      const click = beat(t, .81, .14);
      pose.tool = partner ? 'plug' : 'coil';
      if (partner) stroke(68 + 35 * click, .21 + .51 * click, 32 - click * 19);
      else both(46 + 19 * pull, .14 + .27 * pull);
      pose.shiftX = dir * (partner ? 3 * click : -6 * pull);
      pose.roll = -dir * (partner ? 5 * click : 11 * pull);
      pose.head = dir * (partner ? 13 * click : 12 * pull);
      pose.angle = dir * (partner ? 72 - 34 * click : -12 * pull);
      pose.impact = partner ? .77 * click : .27 * click;
      break;
    }
    case 'clap': { const hit = taps(t, 1); stroke(115 - 26 * hit, .28 + hit * .3); pose.impact = hit; pose.bob = -2.8 * arc(t); break; }
    case 'pass': both(53, .06 + .5 * arc(t)); pose.tool = (partner ? t > .48 : t <= .48) ? 'crate' : ''; pose.head = 7 * dir; break;
    case 'throw': {
      const release = ramp(t, .42, .72);
      stroke(partner ? 55 + release * 27 : 55 + 64 * arc(ramp(t, 0, .55)), .28 + release * .31);
      pose.tool = partner ? '' : 'snow';
      pose.airborne = partner ? 0 : release;
      pose.impact = partner ? taps(t, 1) * ramp(t, .4, .7) : 0;
      pose.head = dir * (partner ? -12 : 8) * release;
      break;
    }
    case 'duck': stroke(36 + swing * 36, .21); pose.bob = (partner ? 7 : -5) * arc(t); pose.roll = (partner ? -13 : 10) * dir * arc(t); pose.squash = partner ? .14 * arc(t) : 0; break;
    case 'bow': stroke(40, .02); pose.roll = 13 * dir * arc(t); pose.head = 19 * dir * arc(t); pose.bob = 5 * arc(t); pose.blink = arc(t); break;
    case 'dance': {
      const step = wave(t * (partner ? 4 : 3) + (partner ? .32 : 0)) * acting;
      const accent = beat(t, partner ? .66 : .45,.14) * acting;
      both(partner ? 42 + 22*step : 77 + 30*step,.12);
      if (partner) stroke(68 + 54*accent,.17,45);
      pose.bob = -(partner ? 4 : 8)*Math.abs(step)-7*accent;
      pose.roll = (partner ? -10 : 16)*step*dir;
      pose.shiftX = dir*(partner ? -8 : 7)*step;
      pose.rig.footLiftL = Math.max(0,step)*(partner ? 17 : 12);
      pose.rig.footLiftR = Math.max(0,-step)*(partner ? 9 : 16);
      break;
    }
    case 'point': stroke(62, .74 * arc(t)); pose.head = 17 * dir * arc(t); break;
    case 'toast': { const hit = taps(t, 1); stroke(64 + hit * 24, .23 + hit * .2); pose.angle = dir * (16 + hit * 12); pose.impact = hit * .8; break; }
    case 'spar': {
      const jab = partner ? beat(t, .5, .13) : beat(t, .27, .12) + beat(t, .73, .12);
      const slip = partner ? beat(t, .27, .15) + beat(t, .73, .15) : beat(t, .5, .15);
      guard();
      stroke(111 - 20 * jab, .12 + jab * .46, 68 - jab * 65);
      pose.shiftX = dir * (3 * jab - 6 * slip);
      pose.roll = dir * (7 * jab - 13 * slip + 3 * swing);
      pose.bob = 5 * slip - Math.abs(swing) * 2;
      pose.squash = .1 * slip;
      pose.angle = -dir * (25 + 42 * jab);
      pose.rig['footLift' + other] = 12 * jab;
      break;
    }
    case 'feint': {
      const fake = beat(t, .35, .2);
      const laugh = beat(t, .76, .22);
      guard();
      if (partner) {
        pose.shiftX = -dir * fake * 9;
        pose.roll = -dir * fake * 18;
        pose.bob = 8 * fake - 2.5 * laugh;
        pose.squash = .13 * fake;
        pose.blink = fake;
      } else {
        stroke(99 + fake * 22, .09 + fake * .28, 44);
        pose.shiftX = dir * fake * 4;
        pose.head = dir * laugh * 18;
        pose.bob = -4 * laugh;
      }
      break;
    }
    case 'airkick': {
      const lift = beat(t, .4, .3);
      const kick = beat(t, .49, .14);
      guard(.07);
      if (partner) {
        both(56, .15);
        pose.shiftX = -dir * 7 * kick;
        pose.bob = 8 * lift;
        pose.roll = -dir * 12 * kick;
        pose.squash = .16 * kick;
      } else {
        pose.rig['footLift' + hand] = lift * 21;
        pose.rig['knee' + hand] = (lift - kick * .55) * 42;
        pose.rig['leg' + hand] = -dir * (lift * 14 + kick * 70);
        pose.rig['kick' + hand] = kick * .55;
        pose.roll = -dir * 13 * kick;
        pose.bob = -4 * kick;
        pose.shiftX = dir * 2 * kick;
      }
      break;
    }
    case 'mimic': {
      const copy = partner ? ramp(t, .13, .98) : t;
      const wink = beat(copy, .28, .17) + beat(copy, .72, .18);
      const strut = wave(copy * 2);
      stroke(56 + strut * 45, .23 + .12 * wink, 37);
      pose.rig['arm' + other] = dir * (33 - strut * 30) * acting;
      pose.rig['footLift' + hand] = Math.max(0, strut) * 16;
      pose.rig['footLift' + other] = Math.max(0, -strut) * 16;
      pose.head = dir * 20 * strut;
      pose.blink = wink;
      pose.bob = -2 * Math.abs(strut);
      break;
    }
    case 'shoulderTap': {
      const tap = beat(t, .41, .19);
      const look = beat(t, .68, .3);
      stroke(partner ? 35 : 67 + 24 * tap, partner ? .04 : .1 + .48 * tap, 36);
      pose.head = dir * (partner ? -27 * look : 16 * tap);
      pose.shiftX = dir * (partner ? -2 * tap : 4 * tap);
      pose.blink = partner ? tap : look * .4;
      pose.bob = partner ? -3 * tap : -4 * look;
      break;
    }
    case 'fistbump': {
      const meet = beat(t, .48, .29);
      stroke(94, .15 + .48 * meet, 46 - 32 * meet);
      pose.shiftX = dir * meet * 4;
      pose.roll = dir * meet * 6;
      pose.impact = beat(t, .49, .09) * .82;
      pose.head = dir * 5 * meet;
      break;
    }
    case 'prankBox': {
      const surprise = beat(t, .56, .23);
      if (partner) {
        pose.tool = '';
        both(30 + 45 * surprise, .11);
        pose.shiftX = -dir * 10 * surprise;
        pose.bob = -7 * surprise;
        pose.roll = -dir * 18 * surprise;
        pose.rig['footLift' + other] = surprise * 13;
      } else {
        both(62, .17);
        pose.tool = t < .45 ? 'crate' : 'surprise';
        pose.angle = dir * 8 * wave(t * 2);
        pose.impact = beat(t, .52, .1) * .7;
        pose.head = dir * 12 * surprise;
      }
      break;
    }
    case 'rockPaper': {
      const count = t < .61 ? taps(t / .61, 3) : 0;
      const reveal = ramp(t, .56, .72);
      stroke(77 + count * 23 + reveal * 14, .14 + reveal * .38, 38);
      pose.tool = t > .62 ? (partner ? 'paperSign' : 'rockSign') : '';
      pose.angle = dir * 15 * (1 - reveal);
      pose.impact = beat(t, .69, .1) * .55;
      pose.head = (partner ? -13 : 10) * dir * reveal;
      pose.bob = partner ? -4 * reveal : count * 2;
      break;
    }
    case 'raceFlag': {
      const start = beat(t, .62, .21);
      if (partner) {
        pose.tool = '';
        stroke(31 + start * 66, .12);
        pose.bob = -7 * start;
        pose.roll = dir * (start * 11 - 5);
        pose.shiftX = -dir * 7 * start;
        pose.rig['footLift' + hand] = start * 20;
      } else {
        stroke(117 - start * 65, .22, 20);
        pose.angle = dir * (8 + 55 * start);
        pose.blink = start * .44;
        pose.impact = beat(t, .64, .11) * .6;
      }
      break;
    }
    case 'reprimand': {
      const lecture = t < .64 ? taps(t / .64, 3) : 0;
      const retort = beat(t, .8, .15);
      if (partner) {
        both(15 + 56 * retort, .14);
        pose.head = -dir * (17 * lecture + 10 * retort);
        pose.blink = lecture * .58;
      } else {
        stroke(99 + 20 * lecture, .32 + .19 * lecture, 43 - 24 * lecture);
        pose.head = dir * (14 * lecture - 12 * retort);
      }
      pose.roll = dir * (partner ? -7 * lecture : 7 * lecture - 4 * retort);
      break;
    }
    case 'playBump': {
      const bump = beat(t, .38, .2);
      const rebound = beat(t, .67, .23);
      stroke(partner ? 48 + 49 * rebound : 61 + 34 * bump, .12 + .24 * bump, 49);
      pose.shiftX = dir * (partner ? -9 * bump + 5 * rebound : 6 * bump - 5 * rebound);
      pose.roll = dir * (partner ? -22 * bump + 9 * rebound : 13 * bump);
      pose.bob = partner ? -7 * bump + 3 * rebound : 2 * bump - 4 * rebound;
      pose.rig['footLift' + other] = (partner ? bump : rebound) * 18;
      pose.squash = partner ? .13 * rebound : 0;
      break;
    }
    case 'shieldBuddy': {
      const brace = beat(t, .43, .28);
      const peek = beat(t, .79, .16);
      pose.tool = partner ? '' : 'shield';
      if (partner) both(25 + 31 * peek, .09);
      else stroke(96 + 35 * brace, .18 + .36 * brace, 42);
      pose.shiftX = dir * (partner ? -5 * brace : 3 * brace);
      pose.squash = partner ? .22 * brace : .09 * brace;
      pose.bob = partner ? 12 * brace - 3 * peek : 4 * brace;
      pose.roll = -dir * (partner ? 13 : 6) * brace;
      pose.head = dir * (partner ? 26 * peek : 8 * brace);
      pose.impact = partner ? 0 : .9 * beat(t, .51, .13);
      pose.angle = dir * 11 * brace;
      break;
    }
    case 'whoops': {
      const toss = ramp(t, .22, .68);
      const catchBeat = beat(t, .73, .17);
      pose.tool = partner ? (t > .69 ? 'hardhat' : '') : (t < .68 ? 'hardhat' : '');
      pose.airborne = partner ? 0 : toss;
      stroke(partner ? 53 + 84 * catchBeat : 64 + 44 * beat(t, .25, .17), .17 + .35 * catchBeat, 29);
      pose.bob = partner ? -8 * catchBeat : 5 * beat(t, .54, .22);
      pose.head = dir * (partner ? 13 * catchBeat : -17 * arc(toss));
      pose.angle = partner ? -dir * catchBeat * 14 : dir * toss * 170;
      break;
    }
    case 'bananaSlip': {
      const skid = beat(t, .48, .22);
      const gasp = beat(t, .62, .24);
      pose.tool = partner || t > .48 ? '' : 'banana';
      both(42 + (partner ? skid * 103 : gasp * 57), .11);
      pose.shiftX = -dir * (partner ? 8.7 * skid : 2.2 * gasp);
      pose.roll = -dir * (partner ? 31 * skid : 9 * gasp);
      pose.bob = partner ? -9 * skid + 7 * gasp : -3 * gasp;
      pose.rig['footLift' + hand] = partner ? 27 * skid : 7 * gasp;
      pose.rig['stride' + hand] = dir * (partner ? 31 * skid : 6 * gasp);
      pose.blink = partner ? .42 * gasp : .65 * gasp;
      break;
    }
    case 'rubberDuck': {
      const explain = taps(t, 3);
      const idea = beat(t, .78, .16);
      pose.tool = partner ? (t > .69 ? 'diagnostic' : '') : 'duck';
      stroke(partner ? 48 + 69 * idea : 72 + 13 * explain, .22 + .27 * idea, 39);
      pose.rig['arm' + other] = dir * (partner ? 34 + 31 * idea : 48 + 37 * explain) * acting;
      pose.head = dir * (partner ? -11 + 21 * idea : 11 * explain - 16 * idea);
      pose.bob = -5 * idea;
      pose.angle = dir * (partner ? -8 * idea : 11 * explain);
      pose.impact = partner ? .62 * idea : 0;
      break;
    }
    case 'tapeTrap': {
      const stretch = ramp(t, .14, .52);
      const snap = beat(t, .62, .15);
      pose.tool = partner ? (t > .56 ? 'springs' : '') : 'tape';
      stroke(58 + 26 * stretch, .13 + .53 * stretch, 36 - snap * 22);
      pose.roll = -dir * (partner ? 22 : 8) * snap;
      pose.shiftX = -dir * (partner ? 9 * snap : 3.5 * stretch);
      pose.bob = partner ? -7 * snap : 3 * snap;
      pose.angle = dir * (partner ? 62 * snap : 86 - 42 * snap);
      pose.impact = partner ? .65 * snap : 0;
      break;
    }

    case 'bananaToss': {
      const windup = beat(t, .18, .16);
      const flick = beat(t, .34, .13);
      const flight = ramp(t, .32, .63);
      const catchBeat = beat(t, .64, .19);
      const laugh = beat(t, .83, .16);
      if (partner) {
        stroke(62 + 60 * catchBeat + 30 * laugh, .17 + .46 * catchBeat, 36 + 18 * laugh);
        pose.tool = t >= .63 ? 'bananaSnack' : '';
        pose.roll = dir * (9 * catchBeat - 8 * laugh);
        pose.bob = -6 * catchBeat + 4 * laugh;
        pose.angle = dir * (12 - 36 * catchBeat);
        pose.head = -dir * (16 * arc(flight) + 13 * laugh);
      } else {
        stroke(59 + 78 * flick - 36 * windup, .12 + .5 * flick, 34 + 25 * windup);
        pose.tool = t < .63 ? 'bananaSnack' : '';
        pose.airborne = flight;
        pose.angle = dir * (35 * windup - 22 * flick + 320 * flight);
        pose.roll = dir * (15 * flick - 14 * windup);
        pose.bob = 4 * windup - 8 * flick - 3 * laugh;
        pose.head = -dir * 18 * arc(flight);
        pose.rig['footLift' + other] = 10 * flick;
      }
      pose.blink = .72 * laugh;
      break;
    }
    case 'whipCrack': {
      const circle = ramp(t, .04, .46) * (1 - ramp(t, .46, .59));
      const flick = beat(t, .58, .12);
      const recoil = beat(t, .73, .16);
      stroke(62 + 77 * circle + 32 * flick, .14 + .57 * flick, 32 + 24 * circle - 21 * flick);
      pose.tool = flick > .16 ? (dir > 0 ? 'playWhipSnap' : 'playWhipSnapLeft') : (dir > 0 ? 'playWhip' : 'playWhipLeft');
      pose.angle = dir * (-83 * circle + 11 * flick + 33 * recoil);
      pose.rig['arm' + other] = dir * (31 + 43 * recoil) * acting;
      pose.rig['footLift' + other] = 13 * flick;
      pose.bob = -5 * flick + 4 * recoil;
      pose.shiftX = dir * (5 * flick - 4 * recoil);
      pose.roll = dir * (14 * flick - 11 * circle - 7 * recoil);
      pose.head = dir * (-15 * circle + 8 * recoil);
      pose.blink = .74 * flick;
      break;
    }
    case 'shareGingerbread': {
      const offer = beat(t, .36, .25);
      const thanks = beat(t, .57, .13);
      const nibble = beat(t, .75, .11) + beat(t, .89, .10);
      if (partner) {
        stroke(53 + 26 * offer + 53 * nibble, .17 + .49 * offer, 44 + 17 * nibble);
        pose.tool = t >= .43 && t <= .88 ? 'gingerbread' : '';
        pose.rig['arm' + other] = dir * (33 + 29 * thanks) * acting;
        pose.bob = -4 * thanks - 2 * nibble;
        pose.head = dir * (13 * thanks - 8 * nibble);
        pose.angle = -dir * (9 + 36 * nibble);
      } else {
        stroke(69 + 12 * offer + 42 * nibble, .15 + .52 * offer, 36 + 15 * nibble);
        pose.tool = t < .65 ? 'gingerbreadTin' : t <= .85 ? 'gingerbread' : '';
        pose.bob = 3 * offer - 2 * nibble;
        pose.roll = dir * (6 * offer - 4 * nibble);
        pose.angle = dir * (6 * offer - 15 * nibble);
        pose.head = dir * (13 * offer - 12 * thanks);
      }
      pose.blink = .77 * nibble;
      break;
    }
    case 'teamCheer': {
      const meet = beat(t, .28, .16);
      const cheer = beat(t, .56, .17) + beat(t, .82, .14);
      stroke(58 + 62 * meet + 93 * cheer, .12 + .51 * meet + .08 * cheer, 37 - 23 * meet);
      pose.rig['arm' + other] = dir * (23 + 120 * cheer) * acting;
      pose.rig['footLift' + hand] = (partner ? 12 : 19) * cheer;
      pose.rig['footLift' + other] = (partner ? 19 : 12) * cheer;
      pose.bob = -12 * cheer;
      pose.squash = .08 * beat(t, .42, .12);
      pose.shiftX = dir * (4 * meet - 3 * cheer);
      pose.roll = dir * (5 * meet + (partner ? -8 : 8) * cheer);
      pose.head = dir * (11 * meet - 12 * cheer);
      pose.impact = partner ? 0 : .58 * meet;
      break;
    }
    case 'waterPlant': {
      const pour = ramp(t, .17, .38) * (1 - ramp(t, .69, .92));
      const sweep = wave(t * 2) * pour;
      stroke(58 - 25 * pour + 6 * sweep, .15 + .4 * pour, 33 - 12 * pour);
      pose.tool = pour > .35 ? (dir > 0 ? 'waterCanPour' : 'waterCanPourLeft') : (dir > 0 ? 'waterCan' : 'waterCanLeft');
      pose.angle = dir * (34 * pour + 8 * sweep);
      pose.rig['arm' + other] = dir * (38 + 30 * pour) * acting;
      pose.shiftX = dir * 4 * sweep;
      pose.head = dir * 17 * pour;
      pose.roll = dir * 9 * pour;
      pose.bob = 4 * pour;
      break;
    }
    case 'prunePlant': {
      const close = beat(t, .32, .10) + beat(t, .56, .10) + beat(t, .78, .11);
      const stretch = ramp(t, .13, .35);
      const inspect = beat(t, .92, .09);
      stroke(60 + 36 * stretch - 25 * close, .19 + .39 * close + .12 * stretch, 31 - 15 * close);
      pose.tool = close > .28 ? 'pruningShearsCut' : 'pruningShears';
      pose.angle = dir > 0 ? -16 * close - 22 * stretch : 180 + 16 * close + 22 * stretch;
      pose.bob = -5 * stretch + 4 * close;
      pose.head = dir * (17 * close - 21 * inspect);
      pose.impact = .35 * close;
      break;
    }
    case 'fertilizePlant': {
      const shake = beat(t, .44, .15) + beat(t, .66, .15);
      const lift = beat(t, .2, .19);
      stroke(57 + 39 * lift - 28 * shake, .18 + .33 * shake, 44 - 18 * shake);
      pose.tool = shake > .24 ? (dir > 0 ? 'plantFeedPour' : 'plantFeedPourLeft') : 'plantFeed';
      pose.angle = dir * (48 * shake - 15 * lift);
      pose.rig['arm' + other] = dir * (35 + 28 * lift) * acting;
      pose.roll = dir * (8 * shake - 6 * lift);
      pose.bob = 6 * shake - 5 * lift;
      pose.head = dir * (19 * shake - 7 * lift);
      break;
    }

    case 'secretHandshake': {
      const shake = beat(t, .28, .1) + beat(t, .51, .12);
      const flourish = beat(t, .76, .17);
      stroke(78 + 24 * shake + 42 * flourish, .17 + .47 * shake, 52 - 36 * shake);
      pose.rig['arm' + other] = dir * (45 + 37 * flourish) * acting;
      pose.shiftX = dir * (4 * shake - 3 * flourish);
      pose.roll = dir * (partner ? -9 : 9) * flourish;
      pose.bob = -6 * flourish;
      pose.impact = partner ? 0 : .54 * shake;
      break;
    }
  }
  pose.angle *= acting;
  pose.impact *= acting;
  pose.head *= acting;
  pose.bob *= acting;
  pose.roll *= acting;
  pose.squash *= acting;
  pose.blink *= acting;
  if (pose.shiftX) pose.shiftX *= acting;
  for (const [key, value] of Object.entries(pose.rig)) {
    if (/^(footLift|stride|leg|kick|knee)/.test(key)) pose.rig[key] = value * acting;
  }
  if (acting <= .08) {
    pose.tool = '';
    delete pose.sharedTool;
    delete pose.machine;
  }
  return pose;
}

export function carryPose(id: ActionId, walk: Pose, facing: number, partner = false): WorkPose {
  const action: Interaction = ACTIONS[id];
  if (!action.carry) return { ...walk, tool: '', angle: 0, impact: 0, airborne: 0 };
  return {
    ...walk,
    rig: { ...walk.rig, armL: -55, armR: 55, reachL: .09, reachR: .09 },
    tool: partner && id === 'syncWiring' ? 'plug' : action.tool,
    angle: facing < 0 && action.style === 'wheel' ? -12 : 0,
    impact: 0,
    airborne: 0,
  };
}

/** The map moves the vehicle on its route. This pose turns world distance into wheel rotation. */
export function vehicleTravelPose(id: ActionId, distance: number, facing: number): WorkPose | null {
  const machine = id === 'cycleRide' ? 'cityBike' : id === 'dumpGravel' ? 'gravelTruck' :
    VEHICLE_PROJECT_ACTIONS.includes(id) ? 'inspectionTractor' : null;
  if (!machine) return null;
  const travelled = Number.isFinite(distance) ? Math.max(0, distance) : 0;
  const phase = cycle(travelled / 56);
  const dir = facing < 0 ? -1 : 1;
  return {
    ...neutralPose,
    rig: {
      armL: -67, armR: 67, reachL: .15, reachR: .15, elbowL: 32, elbowR: 32,
      footLiftL: machine === 'cityBike' ? 10 + 8*wave(phase) : 12,
      footLiftR: machine === 'cityBike' ? 10 - 8*wave(phase) : 12, kneeL: 36, kneeR: 36,
    },
    bob: -11 + wave(phase * 2) * .65,
    head: dir * (5 + wave(phase) * 1.5),
    roll: dir * wave(phase) * .8,
    tool: '', angle: 0, impact: 0, airborne: 0,
    machine: { id: machine, phase, arm: 0, linkage: 0, bucket: 0, travel: 0, spin: (travelled * 5.8) % 360, material: 0 },
  };
}

/** Keep the same driver and vehicle visible through loading, tipping and the return trip. */
export function truckDriverPose(distance: number, facing: number, cargo: number, unloading?: number): WorkPose {
  const pose = vehicleTravelPose('dumpGravel', distance, facing)!;
  const dir = facing < 0 ? -1 : 1;
  pose.shiftX = dir * 36;
  pose.bob = -12 + (unloading === undefined ? pose.bob + 11 : 0);
  pose.machine!.cargo = clampUnit(cargo);
  if (unloading !== undefined) {
    const tipping = workPose('dumpGravel', unloading, facing);
    pose.machine = tipping.machine ?? { ...pose.machine!, spin:0, cargo:unloading >= .8 ? 0 : cargo };
    pose.head = tipping.head;
    pose.roll = 0;
    pose.rig.armR = 67 - 18 * Math.sin(Math.PI * clampUnit(unloading));
  }
  return pose;
}

type Point = { x: number; y: number };
export type GroundPath = { points: Point[]; lengths: number[]; distance: number };

/** Follow a street via the project column edge, then take the final few steps to its work point. */
export function groundPath(from: Point, to: Point, streetX: number, streetY: number): GroundPath {
  const points = [from, { x: from.x, y: streetY }, { x: streetX, y: streetY }, { x: streetX, y: to.y }, to];
  const lengths = points.slice(1).map((point, i) => Math.hypot(point.x - points[i].x, point.y - points[i].y));
  return { points, lengths, distance: lengths.reduce((sum, length) => sum + length, 0) };
}

export function groundPoint(path: GroundPath, progress: number): Point & { facing: number } {
  let distance = path.distance * clampUnit(progress);
  for (const [index, length] of path.lengths.entries()) {
    if (length <= .001) continue;
    if (distance <= length + .001) {
      const a = path.points[index];
      const b = path.points[index + 1];
      const facing = Math.abs(a.x - b.x) > .001 ? Math.sign(b.x - a.x) : Math.sign(path.points[path.points.length - 1].x - path.points[0].x) || 1;
      return { x: mix(a.x, b.x, clampUnit(distance / length)), y: mix(a.y, b.y, clampUnit(distance / length)), facing };
    }
    distance -= length;
  }
  return { ...path.points[path.points.length - 1], facing: 1 };
}
