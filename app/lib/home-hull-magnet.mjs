/**
 * W94 Home sphere snap — hull magnet prefers the visible fire ring over console floor.
 */

/**
 * @param {{ left: number, top: number, width: number, height: number }} rect
 * @param {number} x
 * @param {number} y
 * @param {number} padding
 */
export function insideExpandedRect(rect, x, y, padding) {
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    x >= rect.left - padding &&
    x <= rect.left + rect.width + padding &&
    y >= rect.top - padding &&
    y <= rect.top + rect.height + padding
  );
}

/**
 * @param {{ width: number, height: number }} rect
 */
export function hullMagnetPadding(rect) {
  return Math.max(48, Math.min(rect.width, rect.height) * 0.12);
}

/**
 * @param {{ left: number, top: number, width: number, height: number } | null} box
 * @param {number} x
 * @param {number} y
 */
export function auraMagnetHitFromBox(box, x, y) {
  if (!box) return null;
  const pad = hullMagnetPadding(box);
  return insideExpandedRect(box, x, y, pad) ? { kind: 'architect' } : null;
}

/**
 * @param {() => Element | null | undefined} queryMain
 * @param {() => Element | null | undefined} queryFire
 * @param {(el: Element) => DOMRect} measure
 */
export function resolveHullMagnetRect(queryMain, queryFire, measure) {
  const fireEl = queryFire();
  if (fireEl) {
    const fireRect = measure(fireEl);
    if (fireRect.width > 0 && fireRect.height > 0) return fireRect;
  }
  const main = queryMain();
  if (!main) return null;
  const hull =
    main.querySelector?.('.vfh-console-hit,.vfh-console-floor,.vfh-console') || main;
  return measure(hull);
}

/**
 * @param {Document} doc
 */
export function documentHullMagnetRect(doc) {
  return resolveHullMagnetRect(
    () => doc.querySelector('.vfh-console,[data-main-figure],.vfh-center>.vfh-figure'),
    () => doc.querySelector('[data-ship-fire-sphere],.vfh-owl-sphere--fire'),
    (el) => el.getBoundingClientRect(),
  );
}
