/**
 * Card connection endpoints for Home map wires (W94 slice 3).
 * Keeps object-layer routes aligned with flow-home SVG ports when present.
 */

/**
 * @param {{ left: number, top: number, width: number, height: number }} rect
 * @param {{ x: number, y: number }} toward
 * @returns {{ x: number, y: number } | null}
 */
export function cardEdgePort(rect, toward) {
  if (!rect || !(rect.width > 0) || !(rect.height > 0)) return null;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const tx = typeof toward?.x === 'number' ? toward.x : cx;
  const facing = tx >= cx ? 1 : -1;
  return { x: cx + facing * (rect.width / 2), y: cy };
}

/**
 * @param {{ left: number, top: number, width: number, height: number }} svgRect
 * @param {{ width: number, height: number }} viewBox
 * @param {{ cx: number, cy: number }} port
 * @returns {{ x: number, y: number } | null}
 */
export function svgPortToClient(svgRect, viewBox, port) {
  if (!svgRect || !(svgRect.width > 0) || !viewBox?.width || !viewBox?.height) return null;
  if (!Number.isFinite(port?.cx) || !Number.isFinite(port?.cy)) return null;
  return {
    x: svgRect.left + (port.cx / viewBox.width) * svgRect.width,
    y: svgRect.top + (port.cy / viewBox.height) * svgRect.height,
  };
}

/**
 * @param {{ x: number, y: number }} a
 * @param {{ x: number, y: number }} b
 * @returns {number}
 */
export function endpointSeparationPx(a, b) {
  if (!a || !b) return Number.POSITIVE_INFINITY;
  return Math.hypot(a.x - b.x, a.y - b.y);
}
