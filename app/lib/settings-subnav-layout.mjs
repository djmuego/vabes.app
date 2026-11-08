/** Settings sections tab list: vertical sidebar vs horizontal two-row grid (no scroll). */

export const SETTINGS_NAV_LAYOUT_KEY = 'settings.navLayout';

/** @param {string | null | undefined} stored */
export function readSettingsNavLayout(stored) {
  const v = String(stored ?? '').trim();
  if (v === 'horizontal' || v === 'vertical') return v;
  return 'auto';
}

/** @param {'auto' | 'vertical' | 'horizontal'} preference @param {boolean} wideViewport */
export function resolveSettingsSubnavLayout(preference, wideViewport) {
  const pref = readSettingsNavLayout(preference === 'auto' ? null : preference);
  if (pref === 'vertical') {
    return { orientation: 'vertical', placement: 'side', columns: 1 };
  }
  if (pref === 'horizontal') {
    return { orientation: 'horizontal', placement: 'top', columns: 4 };
  }
  if (wideViewport) {
    return { orientation: 'vertical', placement: 'side', columns: 1 };
  }
  return { orientation: 'horizontal', placement: 'top', columns: 4 };
}
