/** W89-DRAWER-2: apply pure layout to shell + panel (no owl-chat bundle). */

import {
  owlChatDrawerCssVars,
  owlChatDrawerPanelClassNames,
  resolveOwlChatDrawerLayout,
} from './owl-chat-drawer-layout.mjs';

const MANAGED_PANEL_CLASSES = [
  'owl-chat-drawer',
  'owl-chat-drawer-open',
  'owl-chat-drawer-overlay',
  'owl-chat-drawer-dock',
  'owl-chat-drawer-reduced-motion',
];

/**
 * @param {{
 *   viewportWidth: number,
 *   open?: boolean,
 *   prefersReducedMotion?: boolean,
 *   dockWidthPx?: number,
 *   shell?: { style?: CSSStyleDeclaration | { setProperty: (k: string, v: string) => void }, classList?: DOMTokenList },
 *   panel?: { style?: CSSStyleDeclaration | { setProperty?: (k: string, v: string) => void, width?: string, removeProperty?: (k: string) => void, transition?: string }, classList?: DOMTokenList, setAttribute?: (n: string, v: string) => void },
 * }} deps
 */
export function applyOwlChatDrawerLayout(deps) {
  const layout = resolveOwlChatDrawerLayout({
    viewportWidth: deps.viewportWidth,
    open: deps.open,
    prefersReducedMotion: deps.prefersReducedMotion,
    dockWidthPx: deps.dockWidthPx,
  });
  const vars = owlChatDrawerCssVars(layout);

  const shell = deps.shell;
  if (shell?.style?.setProperty) {
    for (const [key, value] of Object.entries(vars)) {
      shell.style.setProperty(key, value);
    }
  }
  shell?.classList?.toggle?.('owl-chat-drawer-shell-open', layout.open && layout.mode === 'dock');
  shell?.classList?.toggle?.('owl-chat-drawer-shell-overlay', layout.open && layout.mode === 'overlay');

  const panel = deps.panel;
  if (panel) {
    const want = owlChatDrawerPanelClassNames(layout);
    for (const c of MANAGED_PANEL_CLASSES) panel.classList?.remove?.(c);
    for (const c of want) {
      if (c === 'vow-panel' || c === 'vow-open') continue;
      panel.classList?.add?.(c);
    }
    panel.classList?.toggle?.('vow-open', layout.open);
    panel.setAttribute?.('aria-hidden', layout.ariaHidden ? 'true' : 'false');
    if (panel.style) {
      panel.style.width = `${layout.panelWidthPx}px`;
      if (layout.prefersReducedMotion) panel.style.transition = 'none';
      else panel.style.removeProperty?.('transition');
    }
  }

  return { layout, vars };
}
