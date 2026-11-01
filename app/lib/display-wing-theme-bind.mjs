/** Applies sampled display-wing visuals to theme SVG part nodes. */

/**
 * @param {Record<string, { setAttribute: (name: string, value: string) => void, removeAttribute?: (name: string) => void }>} parts
 * @param {{ wingScreenOpacity: number, contentTranslateX: number }} visual
 */
export function applyDisplayWingVisualToParts(parts, visual) {
  const screen = parts?.['wing-screen'];
  const content = parts?.['wing-screen-content'];
  if (screen) {
    screen.setAttribute('opacity', String(visual.wingScreenOpacity));
  }
  if (content) {
    const tx = visual.contentTranslateX;
    if (tx) content.setAttribute('transform', `translate(${tx} 0)`);
    else content.removeAttribute?.('transform');
  }
}

/**
 * Frame hook for theme-motion / home renderer (one call per draw).
 * @param {Record<string, unknown>} parts
 * @param {ReturnType<import('./display-wing-visual.mjs').createDisplayWingVisualState>} visualState
 * @param {number} nowMs
 * @param {{ workActive?: boolean }} [opts]
 */
export function integrateDisplayWingFrame(parts, visualState, nowMs, opts = {}) {
  if (!parts || !visualState) return null;
  const visual = visualState.sample(nowMs, opts);
  applyDisplayWingVisualToParts(parts, visual);
  return visual;
}
