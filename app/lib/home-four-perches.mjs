/** Home four-perch layout (W94-HOME-LIFE). Pure geometry + theme slots; no DOM or audio. */

import { fourHomeRoster, isControllerCharacter } from './vabes-family-display.mjs';

/**
 * @param {{ mobile?: boolean }} options
 * @returns {ReadonlyArray<{id:string,theme:string,controller:boolean,leftPct:number,topPct:number,sizePx:number,hover:boolean}>}
 */
export function layoutFourHomePerches(options = {}) {
  const mobile = Boolean(options.mobile);
  const roster = fourHomeRoster('ru');
  const caps = globalThis.VabesThemeArt?.capabilities;
  const templates = mobile
    ? [
        { leftPct: 26, topPct: 38, sizePx: 118 },
        { leftPct: 74, topPct: 38, sizePx: 118 },
        { leftPct: 26, topPct: 62, sizePx: 118 },
        { leftPct: 74, topPct: 62, sizePx: 118 },
      ]
    : [
        { leftPct: 18, topPct: 46, sizePx: 132 },
        { leftPct: 38, topPct: 40, sizePx: 132 },
        { leftPct: 62, topPct: 40, sizePx: 132 },
        { leftPct: 82, topPct: 46, sizePx: 132 },
      ];
  return Object.freeze(
    roster.map((member, index) => {
      const slot = templates[index];
      const themeCaps = caps?.(member.theme);
      const hover = themeCaps ? themeCaps.hover === true && themeCaps.feet !== true : member.theme.startsWith('hologram');
      return Object.freeze({
        id: member.id,
        theme: member.theme,
        controller: isControllerCharacter(member.id),
        leftPct: slot.leftPct,
        topPct: slot.topPct,
        sizePx: slot.sizePx,
        hover,
      });
    }),
  );
}

/** Center point for workflow routes (percent of stage box). */
export function fourPerchRouteCenter(options = {}) {
  const mobile = Boolean(options.mobile);
  return mobile ? { xPct: 50, yPct: 50 } : { xPct: 50, yPct: 44 };
}

/** Map stage percent to legacy route coordinate space used by flow-home SVG. */
export function mapPerchCenterToRoutePoint({ mobile, xPct, yPct }) {
  const width = mobile ? 600 : 1000;
  const height = mobile ? 1000 : 590;
  return {
    x: (xPct / 100) * width,
    y: (yPct / 100) * height,
  };
}

export function resolveFourPerchCenterPoint(options = {}) {
  const mobile = Boolean(options.mobile);
  const center = fourPerchRouteCenter({ mobile });
  return mapPerchCenterToRoutePoint({ mobile, ...center });
}
