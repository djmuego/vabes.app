import { SIZE, type XY } from './galaxyLayout.ts';

const STAGES = [
  { code: '01', limit: 20, label: 'Фундамент' },
  { code: '02', limit: 40, label: 'Основание' },
  { code: '03', limit: 70, label: 'Стены' },
  { code: '04', limit: 100, label: 'Крыша' },
  { code: '05', limit: Infinity, label: 'Готово' },
] as const;

export function projectReadiness(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
}

export function constructionStage(readiness: number | null) {
  return readiness === null ? null : STAGES.find(({ limit }) => readiness < limit) ?? null;
}

const percentFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

export function readinessPercent(readiness: number): string {
  return percentFormat.format(Math.floor(readiness * 10) / 10) + '%';
}

export function readinessLabel(readiness: number | null): string {
  return readiness === null ? 'Нет данных о готовности' : 'Готовность проекта ' + readinessPercent(readiness);
}

/** Visual size only: a crane grows with reported readiness, never with guessed progress. */
export function siteMachineGrowth(readiness: number | null): number {
  const verified = projectReadiness(readiness);
  return verified === null ? 1 : Math.round((.72 + verified * .0039) * 1000) / 1000;
}

export const BUILDING_STYLES = {
  '01': 'Городской дом',
  '02': 'Станция связи',
  '03': 'Оранжерея',
  '04': 'Промышленный корпус',
  '05': 'Архив',
  '06': 'Небоскрёб',
  '07': 'Исследовательский кампус',
  '08': 'Транспортный терминал',
} as const;

export type BuildingStyle = keyof typeof BUILDING_STYLES;

export function isBuildingStyle(value: string): value is BuildingStyle {
  return Object.prototype.hasOwnProperty.call(BUILDING_STYLES, value);
}

const ORIGINAL_STYLES = ['01', '02', '03', '04', '05'] as const;
const KNOWN_VARIANTS = new Map<string, BuildingStyle>([
  ['vabes', '01'], ['luna', '02'], ['webmoon', '03'], ['redhub', '04'], ['pulsatoria', '05'],
]);

export function projectBuildingVariant(projectKey: string): BuildingStyle {
  const key = projectKey.toLowerCase();
  const known = KNOWN_VARIANTS.get(key);
  if (known) return known;
  let hash = 2166136261;
  for (const letter of key) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  return ORIGINAL_STYLES[(hash >>> 0) % ORIGINAL_STYLES.length];
}

export function recommendedBuildingStyle(projectKey: string, laneCount: number): BuildingStyle {
  const key = projectKey.toLowerCase();
  if (key === 'luna') return '06';
  if (key === 'webmoon') return '07';
  const established = KNOWN_VARIANTS.get(key);
  if (established) return established;
  if (laneCount >= 6) return '06';
  if (laneCount >= 4) return '07';
  return projectBuildingVariant(key);
}

/** Ground anchor in the standalone building's coordinates. */
export function projectWorkAnchor(position: XY): XY {
  return { x: position.x + SIZE.building.w / 2, y: position.y + SIZE.building.h - 16 };
}
