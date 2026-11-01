/* Agent skeleton = universal actions + behaviors. Skins (SVG/3D) never live here. */
(() => {
  'use strict';
  if (globalThis.VabesAgentSkeleton) return;

  // Architecture lock: train/pose the skeleton first; swap skins later without rewriting actions.
  const ACTIONS = Object.freeze({
    argue: Object.freeze({ id: 'argue', group: 'social', ru: 'Ругань', en: 'Argue', cue: 'boxing', intensity: 1, ms: 4600 }),
    fun: Object.freeze({ id: 'fun', group: 'social', ru: 'Веселье', en: 'Fun', cue: 'wave', intensity: .9, ms: 4200 }),
    tease: Object.freeze({ id: 'tease', group: 'social', ru: 'Прикол', en: 'Tease', cue: 'whip', intensity: 1, ms: 4000 }),
    dance: Object.freeze({ id: 'dance', group: 'social', ru: 'Танцы', en: 'Dance', cue: 'stretch', intensity: 1, ms: 5200 }),
    wave: Object.freeze({ id: 'wave', group: 'gesture', ru: 'Привет', en: 'Wave', cue: 'wave', intensity: .6, ms: 3200 }),
    boxing: Object.freeze({ id: 'boxing', group: 'gesture', ru: 'Бокс', en: 'Boxing', cue: 'boxing', intensity: .85, ms: 3800 }),
    stretch: Object.freeze({ id: 'stretch', group: 'gesture', ru: 'Потянуться', en: 'Stretch', cue: 'stretch', intensity: .5, ms: 3600 }),
    flex: Object.freeze({ id: 'flex', group: 'gesture', ru: 'Сила', en: 'Flex', cue: 'flex', intensity: .7, ms: 3400 }),
    coffee: Object.freeze({ id: 'coffee', group: 'life', ru: 'Кофе', en: 'Coffee', cue: 'coffee', intensity: .4, ms: 4000 }),
    walk: Object.freeze({ id: 'walk', group: 'life', ru: 'Пройтись', en: 'Walk', cue: 'walk', intensity: .55, ms: 4200 }),
  });

  const SOCIAL = Object.freeze(['argue', 'fun', 'tease', 'dance']);
  const BEHAVIORS = Object.freeze(['calm', 'balanced', 'playful']);

  function action(id) {
    return ACTIONS[String(id || '')] || null;
  }

  function socialCycle(index) {
    return SOCIAL[((Number(index) || 0) % SOCIAL.length + SOCIAL.length) % SOCIAL.length];
  }

  // Skin contract: appearance modules may read action ids; they must not invent skeleton verbs.
  function skinSafePose(actionId) {
    const item = action(actionId);
    return item ? { actionId: item.id, cue: item.cue, intensity: item.intensity, ms: item.ms, group: item.group } : null;
  }

  globalThis.VabesAgentSkeleton = Object.freeze({
    version: 1,
    actions: ACTIONS,
    social: SOCIAL,
    behaviors: BEHAVIORS,
    action,
    socialCycle,
    skinSafePose,
    // Explicit boundary for future 3D/skin packs:
    skinOwns: Object.freeze(['mesh', 'texture', 'svg', 'palette', 'props-look']),
    skeletonOwns: Object.freeze(['action', 'behavior', 'timing', 'link-packet', 'cue']),
  });
})();
