import assert from 'node:assert/strict';
import test from 'node:test';
import { applyOwlChatDrawerLayout } from './owl-chat-drawer-apply.mjs';

function mockClassList(initial = []) {
  const set = new Set(initial);
  return {
    add(c) {
      set.add(c);
    },
    remove(c) {
      set.delete(c);
    },
    toggle(c, on) {
      if (on) set.add(c);
      else set.delete(c);
    },
    has(c) {
      return set.has(c);
    },
    values: () => set.values(),
  };
}

function mockShell() {
  const props = {};
  return {
    style: {
      setProperty(k, v) {
        props[k] = v;
      },
    },
    classList: mockClassList(),
    props,
  };
}

function mockPanel() {
  const attrs = {};
  const style = { width: '', transition: '' };
  style.removeProperty = (k) => {
    if (k === 'transition') style.transition = '';
  };
  return {
    classList: mockClassList(['vow-panel']),
    style,
    setAttribute(n, v) {
      attrs[n] = v;
    },
    attrs,
  };
}

test('open desktop dock sets shell inset vars and panel width', () => {
  const shell = mockShell();
  const panel = mockPanel();
  const { layout, vars } = applyOwlChatDrawerLayout({
    viewportWidth: 1366,
    open: true,
    shell,
    panel,
  });
  assert.equal(layout.contentInsetPx, 380);
  assert.equal(shell.props['--owl-chat-content-inset'], '380px');
  assert.equal(vars['--owl-chat-drawer-width'], '380px');
  assert.equal(panel.style.width, '380px');
  assert.ok(shell.classList.has('owl-chat-drawer-shell-open'));
  assert.ok(panel.classList.has('owl-chat-drawer-dock'));
  assert.ok(panel.classList.has('vow-open'));
  assert.equal(panel.attrs['aria-hidden'], 'false');
});

test('overlay narrow viewport keeps zero inset on shell', () => {
  const shell = mockShell();
  const panel = mockPanel();
  applyOwlChatDrawerLayout({ viewportWidth: 390, open: true, shell, panel });
  assert.equal(shell.props['--owl-chat-content-inset'], '0px');
  assert.ok(shell.classList.has('owl-chat-drawer-shell-overlay'));
  assert.ok(!shell.classList.has('owl-chat-drawer-shell-open'));
  assert.ok(panel.classList.has('owl-chat-drawer-overlay'));
});

test('closed desktop clears shell open class and panel vow-open', () => {
  const shell = mockShell();
  const panel = mockPanel();
  panel.classList.add('vow-open');
  applyOwlChatDrawerLayout({ viewportWidth: 1440, open: false, shell, panel });
  assert.equal(shell.props['--owl-chat-content-inset'], '0px');
  assert.ok(!shell.classList.has('owl-chat-drawer-shell-open'));
  assert.ok(!panel.classList.has('vow-open'));
  assert.equal(panel.attrs['aria-hidden'], 'true');
});

test('reduced motion sets panel transition none', () => {
  const panel = mockPanel();
  applyOwlChatDrawerLayout({
    viewportWidth: 1200,
    open: true,
    prefersReducedMotion: true,
    panel,
  });
  assert.equal(panel.style.transition, 'none');
  assert.ok(panel.classList.has('owl-chat-drawer-reduced-motion'));
});

test('mutation: shell open class requires dock mode not overlay', () => {
  const shell = mockShell();
  applyOwlChatDrawerLayout({ viewportWidth: 390, open: true, shell });
  const wrong = shell.classList.has('owl-chat-drawer-shell-open');
  assert.equal(wrong, false);
});
