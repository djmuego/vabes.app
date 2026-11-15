/**
 * W177 — Home map scene scaffolds (background + semi-transparent grid overlay).
 * Connection animations and project metaphor nodes come later.
 */

export const MAP_SCENE_STORAGE_KEY = 'vabes.home.map.scene.v1';
export const MAP_SCENE_CHANGE_EVENT = 'vabes:home-map-scene';

/** @typedef {'galaxy'|'city'|'forest'|'pirate'} HomeMapSceneId */

export const HOME_MAP_SCENES = Object.freeze({
  galaxy: {
    id: 'galaxy',
    labelRu: 'Космос',
    labelEn: 'Galaxy',
    captionRu: 'Космическая сетка · проекты как планеты',
    captionEn: 'Star grid · projects as planets',
    heroSkin: 'default',
    gridOpacity: 0.22,
    background:
      'radial-gradient(ellipse 120% 80% at 50% 20%, #3d4a7a44, transparent 55%),' +
      'radial-gradient(ellipse 80% 60% at 85% 70%, #6b3a5a22, transparent 50%),' +
      'linear-gradient(165deg, #0a0c14 0%, #12182a 45%, #0d1018 100%)',
    gridTint: '#9eb8ff',
  },
  city: {
    id: 'city',
    labelRu: 'Город',
    labelEn: 'City',
    captionRu: 'Фундамент → здание · сетка кварталов',
    captionEn: 'Foundation → building · district grid',
    heroSkin: 'default',
    gridOpacity: 0.2,
    background:
      'linear-gradient(180deg, #1a2438 0%, #152030 35%, #1c2838 100%),' +
      'repeating-linear-gradient(90deg, #8aa4c40a 0, #8aa4c40a 1px, transparent 1px, transparent 48px)',
    gridTint: '#a8bdd8',
  },
  forest: {
    id: 'forest',
    labelRu: 'Лес',
    labelEn: 'Forest',
    captionRu: 'Росток → дерево · сетка поляны',
    captionEn: 'Sprout → tree · glade grid',
    heroSkin: 'default',
    gridOpacity: 0.19,
    background:
      'radial-gradient(ellipse 90% 70% at 50% 100%, #1e3d2a66, transparent 55%),' +
      'linear-gradient(155deg, #0e1510 0%, #142218 50%, #0f1a14 100%)',
    gridTint: '#7faa88',
  },
  pirate: {
    id: 'pirate',
    labelRu: 'Карибы',
    labelEn: 'Caribbean',
    captionRu: 'Свиток сокровищ · пиратские скины',
    captionEn: 'Treasure scroll · pirate skins',
    heroSkin: 'pirate-parrot',
    gridOpacity: 0.21,
    background:
      'radial-gradient(ellipse 70% 50% at 50% 30%, #c9a35a18, transparent 60%),' +
      'linear-gradient(160deg, #1a1208 0%, #2a1c10 40%, #14100a 100%)',
    gridTint: '#d4b06a',
  },
});

export const DEFAULT_MAP_SCENE_ID = 'city';

export function isHomeMapSceneId(value) {
  return value != null && Object.hasOwn(HOME_MAP_SCENES, String(value));
}

export function normalizeMapSceneId(value) {
  const id = String(value || '').trim();
  return isHomeMapSceneId(id) ? /** @type {HomeMapSceneId} */ (id) : DEFAULT_MAP_SCENE_ID;
}

export function sceneById(id) {
  return HOME_MAP_SCENES[normalizeMapSceneId(id)];
}

/** Cosmetic ship hull presets (1–3 solo + 5-seat); no gameplay effect — UI signal only. */
export const SHIP_SKIN_VARIANT_IDS = Object.freeze(['01-classic', '02-sealed', '03-compact', '04-honeycomb']);

const DEPRECATED_SHIP_VARIANTS = Object.freeze({
  '05-flagship': '04-honeycomb',
  '06-solar-seven': '04-honeycomb',
  '07-solar-eight': '04-honeycomb',
  '08-solar-circle': '04-honeycomb',
  '09-solar-orbit': '04-honeycomb',
});

export function normalizeShipSkinVariant(id) {
  const raw = String(id || '01-classic');
  if (SHIP_SKIN_VARIANT_IDS.includes(raw)) return raw;
  return DEPRECATED_SHIP_VARIANTS[raw] || '01-classic';
}

/** Keys for onboarding copy stored in DB (not hardcoded tour text). */
export const ONBOARDING_GUIDE_DB_KEYS = Object.freeze({
  welcome: 'home.onboarding.welcome',
  mapScenePicker: 'home.onboarding.map_scene_picker',
  shipSkins: 'home.onboarding.ship_skins',
  pirateMode: 'home.onboarding.pirate_skins',
});

export function sceneStageDataset(sceneId) {
  const scene = sceneById(sceneId);
  return {
    mapScene: scene.id,
    heroSkin: scene.heroSkin,
  };
}

export function assertMapScenesWired(flowHomeJs) {
  if (!flowHomeJs.includes('VabesHomeMapScenes?.mount')) {
    throw new Error('flow-home must mount VabesHomeMapScenes on the workspace stage');
  }
}
