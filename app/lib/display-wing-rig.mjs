/** W103 display-wing rig constants and SVG structure checks. */

export const WING_SCREEN_IDLE_OPACITY = 0.18;
export const WING_SCREEN_ACTIVE_OPACITY = 1;
export const GESTURE_FLASH_MS = 160;
export const GESTURE_RETURN_MS = 280;
export const COMMAND_PULSE_MS = 180;
export const COMMAND_SIGNAL_TRAVEL_MS = 240;

export const DISPLAY_WING_PARTS = Object.freeze([
  'wing-screen',
  'wing-screen-content',
  'accessory',
]);

/**
 * @param {string} svgMarkup theme fragment or full SVG
 * @returns {{ ok: true } | { ok: false, reason: string }}
 */
export function validateDisplayWingRigMarkup(svgMarkup) {
  const src = String(svgMarkup ?? '');
  if (!src.includes('data-part="wing-left"')) {
    return { ok: false, reason: 'missing wing-left anchor' };
  }
  for (const part of DISPLAY_WING_PARTS) {
    const needle = `data-part="${part}"`;
    const first = src.indexOf(needle);
    if (first < 0) return { ok: false, reason: `missing ${part}` };
    if (src.indexOf(needle, first + needle.length) >= 0) {
      return { ok: false, reason: `duplicate ${part}` };
    }
  }
  const wingLeftOpen = src.indexOf('<g data-part="wing-left"');
  const screenOpen = src.indexOf('<g data-part="wing-screen"');
  const wingRightOpen = src.indexOf('<g data-part="wing-right"');
  if (wingLeftOpen < 0 || screenOpen < 0 || wingRightOpen < 0) {
    return { ok: false, reason: 'wing groups not found' };
  }
  if (!(wingLeftOpen < screenOpen && screenOpen < wingRightOpen)) {
    return { ok: false, reason: 'wing-screen must nest under wing-left before wing-right' };
  }
  const contentOpen = src.indexOf('<g data-part="wing-screen-content"');
  if (!(screenOpen < contentOpen)) {
    return { ok: false, reason: 'wing-screen-content must nest under wing-screen' };
  }
  return { ok: true };
}

/**
 * Hologram hover theme display-wing SVG (nested under wing-left).
 * @param {{ accent?: string }} [opts]
 */
export function hologramDisplayWingMarkup(opts = {}) {
  const accent = opts.accent ?? '#a0f2f9';
  return `<g data-part="wing-screen" opacity="${WING_SCREEN_IDLE_OPACITY}">
   <rect x="98" y="188" width="34" height="22" rx="3" fill="${accent}" fill-opacity=".35" stroke="#d2d8f3" stroke-width=".8"/>
   <g data-part="wing-screen-content" clip-path="inset(0)">
    <path d="M102 194H128" stroke="#e0eaff" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M102 199H120" stroke="#e0eaff" stroke-width="1" stroke-linecap="round" opacity=".85"/>
    <path d="M102 204H124" stroke="#e0eaff" stroke-width="1" stroke-linecap="round" opacity=".7"/>
    <path d="M124 206L128 203L128 209Z" fill="#7dffb2" stroke="#5ecf96" stroke-width=".6"/>
   </g>
  </g>`;
}

/** Small chest accessory group for hologram torso. */
export function hologramAccessoryMarkup() {
  return `<g data-part="accessory"><circle cx="160" cy="188" r="4.5" fill="none" stroke="#ffce6b" stroke-width="1.1" opacity=".85"/><path d="M160 184L162 190L160 192L158 190Z" fill="#ffce6b" fill-opacity=".55"/></g>`;
}
