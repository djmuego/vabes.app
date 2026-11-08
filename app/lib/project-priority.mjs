/**
 * Portfolio project priority — four tiers (browser + Node).
 * Legacy status.json values high|medium|low map to fire|spark|water.
 */

/** @type {readonly ['idle', 'water', 'spark', 'fire']} left → right on hub slider (low → high) */
export const PROJECT_PRIORITY_TIERS = Object.freeze(['idle', 'water', 'spark', 'fire']);

/** @deprecated use PROJECT_PRIORITY_TIERS */
export const PROJECT_PRIORITY_TIER_ORDER = PROJECT_PRIORITY_TIERS;

export const PROJECT_PRIORITY_DEFAULT_RANK = Object.freeze({
  idle: 12,
  water: 37,
  spark: 62,
  fire: 87,
});

const LEGACY_TIER_MAP = Object.freeze({
  high: 'fire',
  medium: 'spark',
  low: 'water',
  minimal: 'idle',
  lowest: 'idle',
  decrease: 'idle',
});

/**
 * @param {unknown} tier
 * @returns {'idle' | 'water' | 'spark' | 'fire'}
 */
export function coerceProjectPriorityTier(tier) {
  const t = String(tier ?? 'spark')
    .trim()
    .toLowerCase();
  if (/** @type {readonly string[]} */ (PROJECT_PRIORITY_TIERS).includes(t)) {
    return /** @type {'idle' | 'water' | 'spark' | 'fire'} */ (t);
  }
  const mapped = LEGACY_TIER_MAP[/** @type {keyof typeof LEGACY_TIER_MAP} */ (t)];
  if (mapped) return mapped;
  return 'spark';
}

/**
 * @param {number} rank
 * @returns {'idle' | 'water' | 'spark' | 'fire'}
 */
export function tierFromNumericRank(rank) {
  const r = Math.max(0, Math.min(100, Math.round(rank)));
  if (r >= 76) return 'fire';
  if (r >= 51) return 'spark';
  if (r >= 26) return 'water';
  return 'idle';
}

/**
 * @param {unknown} input
 * @returns {{ tier: 'idle' | 'water' | 'spark' | 'fire', rank: number, sortKey: number }}
 */
export function normalizeProjectPriority(input) {
  if (typeof input === 'number' && Number.isFinite(input)) {
    const rank = Math.max(0, Math.min(100, Math.round(input)));
    const tier = tierFromNumericRank(rank);
    return { tier, rank, sortKey: rank };
  }
  const raw = input && typeof input === 'object' ? /** @type {Record<string, unknown>} */ (input) : {};
  if (typeof input === 'string') {
    const tier = coerceProjectPriorityTier(input);
    const rank = PROJECT_PRIORITY_DEFAULT_RANK[tier];
    return { tier, rank, sortKey: rank };
  }
  const tier = coerceProjectPriorityTier(raw.tier ?? raw.level ?? 'spark');
  let rank = Number(raw.rank);
  if (!Number.isFinite(rank)) rank = PROJECT_PRIORITY_DEFAULT_RANK[tier];
  rank = Math.max(0, Math.min(100, Math.round(rank)));
  const resolvedTier = tierFromNumericRank(rank);
  if (resolvedTier !== tier && raw.tier == null && raw.level == null) {
    return { tier: resolvedTier, rank, sortKey: rank };
  }
  return { tier, rank, sortKey: rank };
}

/**
 * @param {'idle' | 'water' | 'spark' | 'fire' | string} tier
 */
export function projectPriorityTierIndex(tier) {
  const t = coerceProjectPriorityTier(tier);
  const idx = PROJECT_PRIORITY_TIERS.indexOf(t);
  return idx >= 0 ? idx : 2;
}

/**
 * @param {number} index 0..3
 */
export function projectPriorityFromSliderIndex(index) {
  const i = Math.max(0, Math.min(PROJECT_PRIORITY_TIERS.length - 1, Math.round(Number(index))));
  const tier = PROJECT_PRIORITY_TIERS[i];
  const rank = PROJECT_PRIORITY_DEFAULT_RANK[tier];
  return { tier, rank, sortKey: rank };
}

/**
 * @param {{ sortKey?: number } | null | undefined} a
 * @param {{ sortKey?: number } | null | undefined} b
 */
export function compareProjectPriority(a, b) {
  return (b?.sortKey ?? PROJECT_PRIORITY_DEFAULT_RANK.spark) - (a?.sortKey ?? PROJECT_PRIORITY_DEFAULT_RANK.spark);
}

/**
 * @param {'ru' | 'en'} language
 * @param {'idle' | 'water' | 'spark' | 'fire' | string} tier
 */
export function projectPriorityAriaText(language, tier) {
  const t = coerceProjectPriorityTier(tier);
  const ru = {
    idle: 'Минимальный приоритет',
    water: 'Низкий приоритет — вода',
    spark: 'Средний приоритет — молния',
    fire: 'Максимальный приоритет — огонь',
  };
  const en = {
    idle: 'Minimal priority',
    water: 'Low priority — water',
    spark: 'Medium priority — spark',
    fire: 'Top priority — fire',
  };
  const table = language === 'en' ? en : ru;
  return table[t];
}
