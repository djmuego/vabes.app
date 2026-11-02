/**
 * W94 slice 3 — normalized polyline sampling for Home link packets (pure, no DOM).
 */

/**
 * @param {number} n
 * @param {number} lo
 * @param {number} hi
 */
export function clamp01(n, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, Number(n) || 0));
}

/**
 * @param {{ x: number, y: number } | null | undefined} p
 */
export function copyPoint(p) {
  return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : null;
}

/**
 * @param {ReadonlyArray<{ x: number, y: number }>} points
 * @param {number} t — 0..1 along the polyline by segment count
 * @returns {{ x: number, y: number } | null}
 */
export function samplePolyline(points, t) {
  if (!points?.length) return null;
  if (points.length === 1) return copyPoint(points[0]);
  const u = clamp01(t, 0, 1) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(u));
  const f = u - i;
  const a = points[i];
  const b = points[i + 1];
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}

/**
 * Prefer geometry sampled from the visible SVG route (same endpoints as wires).
 *
 * @param {{ wire: ReadonlyArray<{ x: number, y: number }> | null, visible: ReadonlyArray<{ x: number, y: number }> | null, minVisible?: number }} input
 * @returns {ReadonlyArray<{ x: number, y: number }> | null}
 */
export function chooseRoutePoints(input) {
  const minVisible = input?.minVisible ?? 2;
  const visible = input?.visible?.filter((p) => copyPoint(p)).map(copyPoint);
  if (visible && visible.length >= minVisible) return visible;
  const wire = input?.wire?.filter((p) => copyPoint(p)).map(copyPoint);
  if (wire && wire.length >= 2) return wire;
  return visible?.length ? visible : wire?.length ? wire : null;
}
