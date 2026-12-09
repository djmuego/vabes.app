/** Stroke icons for main nav (collapsed sidebar) and planning chat bubbles. */

const S = 'stroke="currentColor" stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round"';

export const UI_NAV_ICON_SVG = Object.freeze({
  home: `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path ${S} d="m3 10 9-7 9 7"/><path ${S} d="M5 10v10a1 1 0 0 0 1 1h3v-6h6v6h3a1 1 0 0 0 1-1V10"/></svg>`,
  'meta-architect': `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="5" r="2" ${S.replace('fill="none"', '')}/><circle cx="5" cy="19" r="2" ${S.replace('fill="none"', '')}/><circle cx="19" cy="19" r="2" ${S.replace('fill="none"', '')}/><path ${S} d="M12 7v4M8.5 15.5 10 13M15.5 15.5 14 13"/></svg>`,
  project: `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path ${S} d="M3 7a2 2 0 0 1 2-2h5l2 2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/></svg>`,
  chats: `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path ${S} d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H8l-5 3V7a8.5 8.5 0 0 1 8.5-8.5h5A8.5 8.5 0 0 1 21 11.5z"/><path ${S} d="M9 10h.01M12 10h.01M15 10h.01"/><path ${S} d="M8.5 13.5c.8 1.2 2 2 3.5 2s2.7-.8 3.5-2"/></svg>`,
  lanes: `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="4" width="18" height="6" rx="1" ${S}/><rect x="3" y="14" width="18" height="6" rx="1" ${S}/><path ${S} d="M7 7h.01M7 17h.01"/></svg>`,
  archive: `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path ${S} d="M3 7h18v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/><path ${S} d="M3 7l2-4h14l2 4"/><path ${S} d="M10 11h4"/></svg>`,
  tokens: `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path ${S} d="M12 2v4"/><path ${S} d="M7 8.5h10"/><path ${S} d="M9 12h6"/><circle cx="12" cy="17" r="4" ${S}/></svg>`,
  logs: `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path ${S} d="M8 6h13M8 12h13M8 18h13"/><path ${S} d="M3 6h.01M3 12h.01M3 18h.01"/></svg>`,
  settings: `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3" ${S}/><path ${S} d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`,
});

export const PLANNING_MSG_ICON_SVG = Object.freeze({
  user: `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path ${S} d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4" ${S}/></svg>`,
  assistant: `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path ${S} d="M21 15a2 2 0 0 1-2 2H8l-5 3V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path ${S} d="M9 10h.01M12 10h.01M15 10h.01"/></svg>`,
  system: `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" ${S}/><path ${S} d="M12 8v4M12 16h.01"/></svg>`,
});

/** @param {string} sectionId */
export function navSectionIconSvg(sectionId) {
  return UI_NAV_ICON_SVG[sectionId] || UI_NAV_ICON_SVG.home;
}

/** @param {'user'|'assistant'|'system'|string} role */
export function planningMsgIconSvg(role) {
  if (role === 'assistant') return PLANNING_MSG_ICON_SVG.assistant;
  if (role === 'system') return PLANNING_MSG_ICON_SVG.system;
  return PLANNING_MSG_ICON_SVG.user;
}
