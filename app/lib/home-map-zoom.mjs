/**
 * W94 — Home workspace map zoom (pure math + wiring asserts).
 */

export const MAP_ZOOM_STORAGE_KEY = 'vabes.home.map.zoom.v1';
/** Notifies flow-home / connections to remeasure card ports after stage scale changes. */
export const MAP_ZOOM_LAYOUT_EVENT = 'vabes:home-map-zoom';
export const MAP_ZOOM_MIN = 0.65;
export const MAP_ZOOM_MAX = 1.8;
export const MAP_ZOOM_STEP = 0.15;

export function clampMapZoom(value) {
  return Math.min(MAP_ZOOM_MAX, Math.max(MAP_ZOOM_MIN, Number(value) || 1));
}

export function roundMapZoom(value) {
  return Math.round(clampMapZoom(value) * 100) / 100;
}

/**
 * Preserve focal point when scale changes inside a scrollable viewport.
 * @param {{ zoom: number, previousZoom: number, viewportWidth: number, viewportHeight: number, scrollLeft: number, scrollTop: number, focusOffsetX: number, focusOffsetY?: number }} params
 */
export function computeMapZoomScroll(params) {
  const {
    zoom,
    previousZoom,
    viewportWidth,
    viewportHeight,
    scrollLeft,
    scrollTop,
    focusOffsetX,
    focusOffsetY = Math.min(viewportHeight, viewportHeight / 2),
  } = params;
  const worldX = (scrollLeft + focusOffsetX) / previousZoom;
  const worldY = (scrollTop + focusOffsetY) / previousZoom;
  return {
    scrollLeft: zoom < 1 ? 0 : Math.max(0, worldX * zoom - focusOffsetX),
    scrollTop: Math.max(0, worldY * zoom - focusOffsetY),
  };
}

export function mapZoomTransformStyle(zoom) {
  const z = roundMapZoom(zoom);
  if (z === 1) return { transform: '', transformOrigin: '', datasetZoom: '' };
  return {
    transform: `scale(${z})`,
    transformOrigin: z < 1 ? '50% 0' : '0 0',
    datasetZoom: String(z),
  };
}

export function assertMapZoomWired(flowHomeJs) {
  if (!flowHomeJs.includes('VabesHomeMapZoom?.mount')) {
    throw new Error('flow-home must mount VabesHomeMapZoom on the workspace viewport');
  }
}

export function assertMapZoomLayoutHook(flowHomeJs) {
  if (!flowHomeJs.includes(MAP_ZOOM_LAYOUT_EVENT)) {
    throw new Error(`flow-home must listen for ${MAP_ZOOM_LAYOUT_EVENT} to relayout connections`);
  }
}

export function assertMapZoomDispatchesLayoutEvent(homeMapZoomJs) {
  if (!homeMapZoomJs.includes(`dispatchEvent(new CustomEvent('${MAP_ZOOM_LAYOUT_EVENT}'`)) {
    throw new Error(`map zoom runtime must dispatch ${MAP_ZOOM_LAYOUT_EVENT} after scale changes`);
  }
}
