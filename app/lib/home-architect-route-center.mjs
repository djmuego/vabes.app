/** W94: route anchor for architect targets when four Home perches are active. */

import { resolveFourPerchCenterPoint } from './home-four-perches.mjs';

const ROUTE_SIZE = Object.freeze({ desktop: { w: 1000, h: 590 }, mobile: { w: 600, h: 1000 } });

export function fourPerchesLayoutActive(doc) {
  return Boolean(doc?.querySelector?.('.vfh-root[data-four-perches="true"]'));
}

/**
 * Client-space midpoint for architect/sphere routes while four perches are shown.
 * @param {DOMRectReadOnly} stageRect
 * @param {{ mobile?: boolean }} [options]
 * @returns {{ x: number, y: number } | null}
 */
export function architectRouteMidClient(stageRect, options = {}) {
  if (!stageRect || stageRect.width <= 0 || stageRect.height <= 0) return null;
  const mobile = Boolean(options.mobile);
  const size = mobile ? ROUTE_SIZE.mobile : ROUTE_SIZE.desktop;
  const pt = resolveFourPerchCenterPoint({ mobile });
  return {
    x: stageRect.left + (pt.x / size.w) * stageRect.width,
    y: stageRect.top + (pt.y / size.h) * stageRect.height,
  };
}
