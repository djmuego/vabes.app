import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DRAWER_OVERLAY_MAX_PX,
  owlChatDrawerCssVars,
  owlChatDrawerPanelClassNames,
  resolveOwlChatDrawerLayout,
} from './owl-chat-drawer-layout.mjs';

test('desktop open reserves main-column inset at default dock width', () => {
  const l = resolveOwlChatDrawerLayout({ viewportWidth: 1366, open: true });
  assert.equal(l.mode, 'dock');
  assert.equal(l.panelWidthPx, 380);
  assert.equal(l.contentInsetPx, 380);
  assert.equal(l.attach, 'edge-slide');
  assert.equal(l.panelTransform, 'translateX(0)');
});

test('desktop closed removes content inset', () => {
  const l = resolveOwlChatDrawerLayout({ viewportWidth: 1440, open: false });
  assert.equal(l.contentInsetPx, 0);
  assert.equal(l.ariaHidden, true);
  assert.equal(l.panelTransform, 'translateX(100%)');
});

test('narrow viewport uses overlay without pushing main content', () => {
  const l = resolveOwlChatDrawerLayout({ viewportWidth: 390, open: true });
  assert.equal(l.mode, 'overlay');
  assert.equal(l.contentInsetPx, 0);
  assert.ok(l.panelWidthPx <= 390 - 20);
});

test('breakpoint at overlay max is overlay mode', () => {
  const at = resolveOwlChatDrawerLayout({ viewportWidth: DRAWER_OVERLAY_MAX_PX, open: true });
  assert.equal(at.mode, 'overlay');
  const above = resolveOwlChatDrawerLayout({ viewportWidth: DRAWER_OVERLAY_MAX_PX + 1, open: true });
  assert.equal(above.mode, 'dock');
});

test('dock width clamps to 360-400', () => {
  assert.equal(resolveOwlChatDrawerLayout({ viewportWidth: 1200, open: true, dockWidthPx: 500 }).panelWidthPx, 400);
  assert.equal(resolveOwlChatDrawerLayout({ viewportWidth: 1200, open: true, dockWidthPx: 300 }).panelWidthPx, 360);
});

test('css vars and class names reflect open overlay + reduced motion', () => {
  const l = resolveOwlChatDrawerLayout({
    viewportWidth: 390,
    open: true,
    prefersReducedMotion: true,
  });
  const vars = owlChatDrawerCssVars(l);
  assert.equal(vars['--owl-chat-drawer-width'], `${l.panelWidthPx}px`);
  assert.equal(vars['--owl-chat-content-inset'], '0px');
  const classes = owlChatDrawerPanelClassNames(l);
  assert.ok(classes.includes('owl-chat-drawer-overlay'));
  assert.ok(classes.includes('owl-chat-drawer-reduced-motion'));
});

test('mutation: dock inset requires open dock mode', () => {
  const broken = resolveOwlChatDrawerLayout({ viewportWidth: 1366, open: true });
  const insetBroken = broken.mode === 'overlay' ? broken.panelWidthPx : 0;
  assert.notEqual(insetBroken, broken.contentInsetPx);
});
