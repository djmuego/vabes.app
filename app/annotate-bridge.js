(() => {
  const core = globalThis.VabesAnnotateCore;
  let armed = false;
  let nonce = '';
  let boardOrigin = '';
  let overlay = null;
  let label = null;
  let controller = null;

  function ensureOverlay() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.setAttribute('data-vabes-annotate-overlay', '');
    Object.assign(overlay.style, {
      position: 'fixed', pointerEvents: 'none', border: '2px solid #d7b77e',
      borderRadius: '2px', zIndex: '2147483646', boxSizing: 'border-box',
    });
    label = document.createElement('div');
    Object.assign(label.style, {
      position: 'fixed', pointerEvents: 'none', zIndex: '2147483647',
      font: '11px/1.3 monospace', color: '#111', background: '#d7b77e', padding: '2px 4px',
      borderRadius: '3px', maxWidth: '240px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
    });
    document.documentElement.append(overlay, label);
  }

  function hideOverlay() {
    if (overlay) overlay.style.display = 'none';
    if (label) label.style.display = 'none';
  }

  function showOverlay(target) {
    if (!target || target.nodeType !== 1) return hideOverlay();
    ensureOverlay();
    const rect = target.getBoundingClientRect();
    overlay.style.display = 'block';
    overlay.style.left = rect.left + 'px';
    overlay.style.top = rect.top + 'px';
    overlay.style.width = Math.max(rect.width, 1) + 'px';
    overlay.style.height = Math.max(rect.height, 1) + 'px';
    const klass = target.className ? '.' + String(target.className).trim().split(/\s+/).slice(0, 2).join('.') : '';
    label.style.display = 'block';
    label.textContent = `${target.localName}${klass} · ${Math.round(rect.width)}×${Math.round(rect.height)}`;
    label.style.left = Math.min(Math.max(rect.left, 0), window.innerWidth - 200) + 'px';
    label.style.top = Math.max(rect.top - 20, 0) + 'px';
  }

  function post(type, payload) {
    if (!boardOrigin || !nonce) return;
    window.parent.postMessage({ type: core.messageType(type), nonce, payload }, boardOrigin);
  }

  function disarm() {
    armed = false;
    controller?.abort();
    controller = null;
    hideOverlay();
    document.documentElement.style.cursor = '';
  }

  function arm() {
    if (armed) return;
    armed = true;
    controller = new AbortController();
    const { signal } = controller;
    document.documentElement.style.cursor = 'crosshair';
    const move = event => {
      const target = document.elementFromPoint(event.clientX, event.clientY);
      if (!target || overlay?.contains(target) || label?.contains(target)) return hideOverlay();
      showOverlay(target);
    };
    const click = event => {
      const target = event.target;
      if (target?.nodeType !== 1 || overlay?.contains(target) || label?.contains(target)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      post('picked', core.buildElementReference(target, window));
      disarm();
    };
    const keydown = event => { if (event.key === 'Escape') { disarm(); post('cancel'); } };
    document.addEventListener('mousemove', move, { passive: true, signal });
    document.addEventListener('click', click, { capture: true, signal });
    document.addEventListener('keydown', keydown, { signal });
  }

  window.addEventListener('message', event => {
    let boardPort = '80';
    try {
      const originUrl = new URL(event.origin);
      boardPort = originUrl.port || '80';
    } catch { return; }
    if (!core.isLocalBoardOrigin(event.origin, boardPort)) return;
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    const parsed = core.parseAnnotateMessage(data);
    if (!parsed) return;
    const kind = parsed.type.slice(core.ANNOTATE_PROTOCOL.length + 1);
    if (kind === 'hello') {
      nonce = String(parsed.nonce || '');
      boardOrigin = event.origin;
      post('hello', { ok: true });
      return;
    }
    if (!nonce || parsed.nonce !== nonce) return;
    if (kind === 'start') arm();
    else if (kind === 'stop' || kind === 'cancel') disarm();
    else if (kind === 'hotkey') armed ? disarm() : arm();
  });
})();