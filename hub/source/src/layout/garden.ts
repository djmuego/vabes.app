export const GARDEN_STYLES = {
  hemp: 'Конопляка · 20+',
  tomato: 'Томатный куст',
  berry: 'Ягодный куст',
  sunflower: 'Солнечный генератор · подсолнух',
  rose: 'Роза релиза',
  tree: 'Дерево',
  oak: 'Дуб · опора проекта',
  wisdom: 'Дерево мудрости',
} as const;
export type GardenStyle = keyof typeof GARDEN_STYLES;
export function isGardenStyle(value: string): value is GardenStyle {
  return Object.prototype.hasOwnProperty.call(GARDEN_STYLES, value);
}
export function recommendedGardenStyle(_laneCount: number): GardenStyle {
  return 'hemp';
}
export function gardenStage(readiness: number | null, variant?: GardenStyle) {
  if (readiness === null || !Number.isFinite(readiness)) return null;
  if (variant === 'tree' || variant === 'oak' || variant === 'wisdom') {
    if (readiness < 5) return '01';
    if (readiness < 10) return '02';
    if (readiness < 70) return '03';
    return readiness < 100 ? '04' : '05';
  }
  if (readiness < 12) return '01';
  if (readiness < 30) return '02';
  if (readiness < 70) return '03';
  return readiness < 100 ? '04' : '05';
}

export type GardenStage = NonNullable<ReturnType<typeof gardenStage>>;
export function gardenStageLabel(stage: GardenStage | null, variant: GardenStyle): string {
  if (stage === null) return 'Стадия неизвестна';
  if (stage === '01') return 'Посев';
  if (stage === '02') return 'Первые всходы';
  const tree = variant === 'tree' || variant === 'oak' || variant === 'wisdom';
  if (stage === '03') return tree ? 'Молодое дерево' : 'Молодое растение';
  if (stage === '04') return tree ? 'Растущая крона' : 'Цветение';
  return tree ? 'Дерево выросло'
    : variant === 'rose' || variant === 'sunflower' ? 'В полном цвету'
    : variant === 'hemp' ? 'Пышный куст' : 'Урожай';
}
