/** W89-DRAWER: pure layout for right-edge owl chat dock (no DOM). */

export const DRAWER_DOCK_MIN_PX = 360;
export const DRAWER_DOCK_MAX_PX = 400;
/** Viewports below this use overlay drawer (no main-column inset). */
export const DRAWER_OVERLAY_MAX_PX = 720;

const DEFAULT_DOCK_PX = 380;

function clampDockWidth(requested) {
  const n = Number(requested);
  if (!Number.isFinite(n)) return DEFAULT_DOCK_PX;
  return Math.min(DRAWER_DOCK_MAX_PX, Math.max(DRAWER_DOCK_MIN_PX, Math.round(n)));
}

/**
 * @param {{
 *   viewportWidth: number,
 *   open?: boolean,
 *   prefersReducedMotion?: boolean,
 *   dockWidthPx?: number,
 * }} input
 */
export function resolveOwlChatDrawerLayout(input) {
  const viewportWidth = Math.max(0, Number(input?.viewportWidth) || 0);
  const open = Boolean(input?.open);
  const prefersReducedMotion = Boolean(input?.prefersReducedMotion);
  const dockWidthPx = clampDockWidth(input?.dockWidthPx);
  const mode = viewportWidth > 0 && viewportWidth <= DRAWER_OVERLAY_MAX_PX ? 'overlay' : 'dock';
  const panelWidthPx =
    mode === 'overlay'
      ? Math.min(dockWidthPx, Math.max(280, viewportWidth - 20))
      : dockWidthPx;
  const contentInsetPx = open && mode === 'dock' ? panelWidthPx : 0;
  return {
    mode,
    open,
    panelWidthPx,
    contentInsetPx,
    edge: 'right',
    attach: 'edge-slide',
    prefersReducedMotion,
    panelTransform: open ? 'translateX(0)' : 'translateX(100%)',
    ariaHidden: !open,
  };
}

/** CSS custom properties for shell + panel (consumer applies to :root / panel). */
export function owlChatDrawerCssVars(layout) {
  const l = layout ?? resolveOwlChatDrawerLayout({ viewportWidth: 1366, open: false });
  return {
    '--owl-chat-drawer-width': `${l.panelWidthPx}px`,
    '--owl-chat-content-inset': `${l.contentInsetPx}px`,
  };
}

export function owlChatDrawerPanelClassNames(layout) {
  const l = layout ?? resolveOwlChatDrawerLayout({ viewportWidth: 1366, open: false });
  const classes = ['vow-panel', 'owl-chat-drawer'];
  if (l.open) classes.push('vow-open', 'owl-chat-drawer-open');
  if (l.mode === 'overlay') classes.push('owl-chat-drawer-overlay');
  else classes.push('owl-chat-drawer-dock');
  if (l.prefersReducedMotion) classes.push('owl-chat-drawer-reduced-motion');
  return classes;
}
