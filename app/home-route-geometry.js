/* View-box route geometry for visual connections only. */
(function (root) {
  'use strict';

  function validPoint(point) {
    return point && Number.isFinite(point.x) && Number.isFinite(point.y);
  }

  function crossesWell(a, b, well) {
    if (!well || !Number.isFinite(well.x) || !Number.isFinite(well.y)) return false;
    const rx = Math.abs(Number(well.rx));
    const ry = Math.abs(Number(well.ry));
    if (!(rx > 0 && ry > 0)) return false;
    const ax = (a.x - well.x) / rx;
    const ay = (a.y - well.y) / ry;
    const bx = (b.x - well.x) / rx;
    const by = (b.y - well.y) / ry;
    const dx = bx - ax;
    const dy = by - ay;
    const length2 = dx * dx + dy * dy;
    const t = length2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length2)) : 0;
    const x = ax + dx * t;
    const y = ay + dy * t;
    return x * x + y * y < 1.12;
  }

  function outsideWell(point, well) {
    if (!well || !(well.rx > 0 && well.ry > 0)) return { ...point };
    const dx = (point.x - well.x) / well.rx, dy = (point.y - well.y) / well.ry;
    const radius = Math.hypot(dx, dy);
    if (radius >= 1.08) return { ...point };
    const angle = radius > .001 ? Math.atan2(dy, dx) : -Math.PI / 2;
    return { x: well.x + Math.cos(angle) * well.rx * 1.08, y: well.y + Math.sin(angle) * well.ry * 1.08 };
  }

  function routeAround(a, b, well) {
    if (!crossesWell(a, b, well)) return [b];
    const start = Math.atan2((a.y - well.y) / well.ry, (a.x - well.x) / well.rx);
    const finish = Math.atan2((b.y - well.y) / well.ry, (b.x - well.x) / well.rx);
    let delta = finish - start;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    // Opposite-side ties use the upper hemisphere so the lower map stays open.
    if (Math.abs(Math.abs(delta) - Math.PI) < .001) delta = Math.sin(start + Math.PI / 2) < 0 ? Math.PI : -Math.PI;
    const count = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 12)));
    const routed = [];
    for (let i = 0; i <= count; i++) {
      const angle = start + delta * i / count;
      routed.push({ x: well.x + Math.cos(angle) * well.rx * 1.18, y: well.y + Math.sin(angle) * well.ry * 1.18 });
    }
    routed.push(b);
    return routed;
  }

  function format(value) {
    const rounded = Math.abs(value) < 0.005 ? 0 : Number(value.toFixed(2));
    return String(rounded);
  }

  function path(points, options = {}) {
    if (!Array.isArray(points) || points.length === 0 || !points.every(validPoint)) return '';
    const well = options?.well;
    // Detour intermediate bends, but keep both real object ports exact.
    const safePoints = points.map((point,index) => index===0||index===points.length-1 ? { ...point } : outsideWell(point, well));
    const routed = [safePoints[0]];
    for (let i = 1; i < safePoints.length; i++) {
      const previous = safePoints[i - 1];
      const current = safePoints[i];
      routed.push(...routeAround(previous, current, well));
    }
    if (routed.length < 2) return `M ${format(routed[0].x)} ${format(routed[0].y)}`;

    // Sharp elbows so bend handles sit on the painted line (no soft cubic offset).
    let result = `M ${format(routed[0].x)} ${format(routed[0].y)}`;
    for (let i = 1; i < routed.length; i++) {
      const b = routed[i];
      result += ` L ${format(b.x)} ${format(b.y)}`;
    }
    return result;
  }

  root.VabesRouteGeometry = Object.freeze({ path });
})(globalThis);
