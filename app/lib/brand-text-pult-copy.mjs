import fs from 'node:fs';
import path from 'node:path';

/** Owner-approved identity copy removed from the Pult (RU fragments). */
export const LEGACY_IDENTITY_RU = [
  'Агенты строят. Сова следит.',
  "'Сова на рабочем столе'",
  "tr(language,'Сова скрыта'",
  'Свободные совы',
];

export const LEGACY_IDENTITY_EN = [
  'The owl keeps watch',
  'Owl on your desktop',
  "'Owl is hidden'",
  'Owl hidden.',
];

export const PULT_SOURCE_PATHS = [
  'app/flow-home.js',
  'app/home-sphere.js',
  'app/index.html',
  'widget/index.html',
];

/**
 * @param {string} repoRoot
 * @param {string[]} legacyNeedles
 */
export function findLegacyIdentityNeedles(repoRoot, legacyNeedles) {
  /** @type {Array<{ file: string, needle: string }>} */
  const hits = [];
  for (const rel of PULT_SOURCE_PATHS) {
    const file = path.join(repoRoot, rel);
    const text = fs.readFileSync(file, 'utf8');
    for (const needle of legacyNeedles) {
      if (text.includes(needle)) hits.push({ file: rel, needle });
    }
  }
  return hits;
}
