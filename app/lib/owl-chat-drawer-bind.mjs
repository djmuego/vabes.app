/** W89-DRAWER-3: wire layout apply to owl-chat panel open/close + viewport. */

import { applyOwlChatDrawerLayout } from './owl-chat-drawer-apply.mjs';

/**
 * @param {string} owlChatSource
 */
export function assertOwlChatDrawerSource(owlChatSource) {
  const need = [
    'ensureDrawerSync',
    'createOwlChatDrawerSync',
    'VabesOwlChatDrawer',
    'syncDrawerLayout',
  ];
  for (const token of need) {
    if (!owlChatSource.includes(token)) {
      throw new Error(`owl-chat missing W89 drawer wiring: ${token}`);
    }
  }
}

/**
 * @param {{
 *   doc?: Document,
 *   window?: Window,
 *   getPanel: () => { style?: object, classList?: DOMTokenList, setAttribute?: Function } | null,
 *   getOpen: () => boolean,
 *   resolveShell?: () => { style?: { setProperty: Function }, classList?: DOMTokenList },
 * }} deps
 */
export function createOwlChatDrawerSync(deps) {
  const doc = deps.doc ?? globalThis.document;
  const win = deps.window ?? globalThis;
  const shell = () =>
    deps.resolveShell?.() ?? {
      style: doc.documentElement.style,
      classList: doc.documentElement.classList,
    };

  function sync() {
    const panel = deps.getPanel?.();
    if (!panel) return null;
    return applyOwlChatDrawerLayout({
      viewportWidth: win.innerWidth ?? 1024,
      open: deps.getOpen?.() ?? false,
      prefersReducedMotion: win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false,
      shell: shell(),
      panel,
    });
  }

  let attached = false;
  function attach() {
    if (attached) return;
    attached = true;
    win.addEventListener?.('resize', sync, { passive: true });
  }

  return { sync, attach };
}
