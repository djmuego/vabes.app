(() => {
  const core = globalThis.VabesAnnotateCore;
  const BRIDGE_SNIPPET = '<script src="http://127.0.0.1:7090/annotate-bridge.js"></script>';
  const MAX_ELEMENTS = core.ANNOTATE_MAX_ELEMENTS;

  function browserUrl(raw) {
    const input = String(raw || '').trim();
    if (!input) throw new Error('empty address');
    const resolved = input.startsWith('/') || /^https?:\/\//i.test(input)
      ? new URL(input, location.origin) : new URL('https://' + input);
    if (!['http:', 'https:'].includes(resolved.protocol) || resolved.username || resolved.password) throw new Error('invalid address');
    return resolved;
  }

  function boardPort() {
    return core.boardPortFromLocation(location);
  }

  function iframeSandbox(url, boardOrigin) {
    return core.iframeSandboxAttribute(url, boardOrigin, boardPort());
  }

  function framePostTarget() {
    return core.frameTargetOrigin(frame, location);
  }

  function postToFrame(kind, payload) {
    const target = framePostTarget();
    if (!target || !bridgeNonce) return;
    try {
      frame.contentWindow?.postMessage({ type: core.messageType(kind), nonce: bridgeNonce, payload }, target);
    } catch {}
  }

  function mount(host, { language, initialUrl, saveUrl, sendNote, restoredTabs, saveTabs, destinationKey, saveDestination, restoredDestination }) {
    if (host.dataset.browserMounted) return;
    host.dataset.browserMounted = '1';
    const en = language === 'en';
    const label = (ru, english) => en ? english : ru;
    const address = host.querySelector('[data-chats-browser-url]');
    let frame = host.querySelector('[data-chats-browser-frame]');
    const frames = host.querySelector('[data-chats-browser-frames]');
    const tabStrip = host.querySelector('[data-chats-browser-tabs]');
    const newTab = host.querySelector('[data-chats-browser-new]');
    const back = host.querySelector('[data-chats-browser-back]');
    const forward = host.querySelector('[data-chats-browser-forward]');
    const reload = host.querySelector('[data-chats-browser-reload]');
    const status = host.querySelector('[data-chats-browser-status]');
    const separate = host.querySelector('[data-chats-browser-external]');
    const marker = host.querySelector('[data-chats-browser-pick]');
    const form = host.querySelector('[data-chats-browser-note-form]');
    const comment = form.querySelector('textarea');
    const manual = form.querySelector('[data-browser-manual-selector]');
    const summary = form.querySelector('[data-browser-note-target]');
    const destField = form.querySelector('[data-browser-note-destination]');
    const moreBtn = form.querySelector('[data-browser-note-more]');
    const copyBridge = host.querySelector('[data-browser-bridge-copy]');
    let url, elements = [], picking, selecting = false, busy = false, bridgeNonce = '', bridgeReady = false;
    const tabs = [];
    let activeTab = null;
    let overlay = null;
    let overlayLabel = null;

    function tabStorageKey(tab) {
      return (destinationKey || 'chats.browser.annotate.dest') + '.' + (tab?.url?.href || 'default');
    }

    function loadDestination(tab) {
      const saved = restoredDestination?.(tabStorageKey(tab));
      if (destField) destField.value = saved === 'meta' ? 'meta' : 'chat';
    }

    function persistDestination(tab) {
      saveDestination?.(tabStorageKey(tab), destField?.value === 'meta' ? 'meta' : 'chat');
    }

    function tabName(tab) {
      if (!tab.url) return label('Новая вкладка', 'New tab');
      return tab.url.host + (tab.url.pathname === '/' ? '' : tab.url.pathname.slice(0, 22));
    }

    function persistTabs() {
      saveTabs?.(JSON.stringify({ urls: tabs.map(tab => tab.url?.href || ''), active: tabs.indexOf(activeTab) }));
    }

    function pageMode() {
      if (!url) return 'empty';
      if (url.origin === location.origin) return 'board';
      if (core.isLoopbackHost(url.hostname) && (url.port || '80') !== boardPort()) return 'loopback';
      return 'external';
    }

    function refreshTabs() {
      tabStrip.replaceChildren();
      tabs.forEach((tab, index) => {
        const item = document.createElement('div');
        item.className = 'chats-browser-tab';
        const select = document.createElement('button');
        select.type = 'button';
        select.setAttribute('role', 'tab');
        select.setAttribute('aria-selected', String(tab === activeTab));
        select.title = tab.url?.href || tabName(tab);
        select.textContent = tabName(tab);
        select.addEventListener('click', () => activateTab(tab));
        item.append(select);
        if (tabs.length > 1) {
          const close = document.createElement('button');
          close.type = 'button';
          close.className = 'chats-browser-tab-close';
          close.setAttribute('aria-label', label('Закрыть вкладку ', 'Close tab ') + (index + 1));
          close.title = label('Закрыть вкладку', 'Close tab');
          close.textContent = '×';
          close.addEventListener('click', () => closeTab(tab));
          item.append(close);
        }
        tabStrip.append(item);
      });
      back.disabled = !activeTab || activeTab.index < 1;
      forward.disabled = !activeTab || activeTab.index >= activeTab.history.length - 1;
      reload.disabled = !activeTab?.url;
      marker.disabled = !activeTab?.url;
      newTab.disabled = tabs.length >= 8;
    }

    function updateStatus() {
      const mode = pageMode();
      const bridgeHint = host.querySelector('[data-browser-bridge-hint]');
      if (bridgeHint) bridgeHint.hidden = mode !== 'loopback' || bridgeReady;
      if (!url) status.textContent = label('Введите адрес страницы.', 'Enter a page address.');
      else if (mode === 'board') status.textContent = label('Аннотировать: наведите на элемент и щёлкните.', 'Annotate: hover and click an element.');
      else if (mode === 'loopback' && !bridgeReady) {
        status.textContent = label('Чтобы показывать элементы на этой странице, добавьте в проект одну строку.', 'To pick elements on this page, add one line to the project.');
      } else if (mode === 'loopback') status.textContent = label('Аннотировать: наведите на элемент и щёлкните.', 'Annotate: hover and click an element.');
      else status.textContent = label('Для внешнего сайта добавьте замечание к адресу.', 'Add a note to the external address.');
    }

    function activateTab(tab) {
      if (!tabs.includes(tab)) return;
      if (activeTab !== tab) clearNote();
      activeTab = tab;
      frame = tab.frame;
      url = tab.url;
      tabs.forEach(entry => { entry.frame.hidden = entry !== tab; });
      address.value = url?.href || '';
      if (url) separate.href = url.href;
      else separate.removeAttribute('href');
      loadDestination(tab);
      updateStatus();
      if (url) saveUrl(url.href);
      refreshTabs();
      persistTabs();
    }

    function closeTab(tab) {
      const index = tabs.indexOf(tab);
      if (index < 0 || tabs.length === 1) return;
      if (tab === activeTab) clearNote();
      tabs.splice(index, 1);
      tab.frame.remove();
      if (tab === activeTab) activateTab(tabs[Math.min(index, tabs.length - 1)]);
      else { refreshTabs(); persistTabs(); }
    }

    function handshakeBridge(tab) {
      bridgeReady = false;
      bridgeNonce = '';
      if (pageMode() !== 'loopback') return;
      bridgeNonce = core.generateNonce();
      postToFrame('hello');
    }

    function onFrameLoad(tab) {
      if (!tab.url) return;
      try {
        const current = tab.frame.contentWindow.location;
        if (current.origin === location.origin && current.href !== tab.url.href) {
          tab.url = browserUrl(current.href);
          tab.history.splice(tab.index + 1);
          tab.history.push(tab.url.href);
          tab.index = tab.history.length - 1;
          if (tab === activeTab) {
            url = tab.url;
            address.value = url.href;
            separate.href = url.href;
            saveUrl(url.href);
          }
          refreshTabs();
          persistTabs();
        }
      } catch {}
      if (tab === activeTab) {
        handshakeBridge(tab);
        updateStatus();
        if (selecting) armPicker();
      }
    }

    function addTab(raw, reuseFrame) {
      const nextFrame = reuseFrame || document.createElement('iframe');
      if (!reuseFrame) {
        nextFrame.title = frame.title;
        nextFrame.referrerPolicy = 'no-referrer';
        nextFrame.setAttribute('data-chats-browser-frame', '');
      }
      if (!reuseFrame) frames.append(nextFrame);
      const tab = { frame: nextFrame, url: null, history: [], index: -1 };
      tabs.push(tab);
      nextFrame.addEventListener('load', () => onFrameLoad(tab));
      activateTab(tab);
      if (raw) { try { open(raw); } catch {} }
      else address.focus();
      return tab;
    }

    function hideOverlay() {
      if (overlay) overlay.style.display = 'none';
      if (overlayLabel) overlayLabel.style.display = 'none';
    }

    function ensureOverlay(doc) {
      if (!overlay || overlay.ownerDocument !== doc) {
        overlay = doc.createElement('div');
        overlay.setAttribute('data-vabes-annotate-overlay', '');
        Object.assign(overlay.style, { position: 'fixed', pointerEvents: 'none', border: '2px solid #d7b77e', borderRadius: '2px', zIndex: '2147483646', boxSizing: 'border-box' });
        overlayLabel = doc.createElement('div');
        Object.assign(overlayLabel.style, { position: 'fixed', pointerEvents: 'none', zIndex: '2147483647', font: '11px/1.3 monospace', color: '#111', background: '#d7b77e', padding: '2px 4px', borderRadius: '3px' });
        doc.documentElement.append(overlay, overlayLabel);
      }
    }

    function showOverlay(target, doc) {
      if (!target) return hideOverlay();
      const view = doc.defaultView;
      ensureOverlay(doc);
      const rect = target.getBoundingClientRect();
      overlay.style.display = 'block';
      overlay.style.left = rect.left + 'px';
      overlay.style.top = rect.top + 'px';
      overlay.style.width = Math.max(rect.width, 1) + 'px';
      overlay.style.height = Math.max(rect.height, 1) + 'px';
      const klass = target.className ? '.' + String(target.className).trim().split(/\s+/).slice(0, 2).join('.') : '';
      overlayLabel.style.display = 'block';
      overlayLabel.textContent = `${target.localName}${klass} · ${Math.round(rect.width)}×${Math.round(rect.height)}`;
      overlayLabel.style.left = Math.min(Math.max(rect.left, 0), view.innerWidth - 200) + 'px';
      overlayLabel.style.top = Math.max(rect.top - 20, 0) + 'px';
    }

    function releaseDocument() {
      if (picking) {
        picking.controller.abort();
        picking.document.documentElement.style.cursor = picking.cursor;
        hideOverlay();
        picking = null;
      }
    }

    function stopPicking() {
      selecting = false;
      releaseDocument();
      marker.setAttribute('aria-pressed', 'false');
      if (pageMode() === 'loopback' && bridgeReady) postToFrame('stop');
    }

    function clearNote() {
      stopPicking();
      elements = [];
      form.hidden = true;
      comment.value = '';
      manual.value = '';
      if (moreBtn) moreBtn.hidden = true;
    }

    function applySandbox(target) {
      const sandbox = iframeSandbox(target, location.origin);
      if (sandbox) frame.setAttribute('sandbox', sandbox);
      else frame.removeAttribute('sandbox');
    }

    function open(raw, fromHistory = false) {
      const target = browserUrl(raw);
      clearNote();
      if (!fromHistory && activeTab.history[activeTab.index] !== target.href) {
        activeTab.history.splice(activeTab.index + 1);
        activeTab.history.push(target.href);
        activeTab.index = activeTab.history.length - 1;
      }
      activeTab.url = target;
      url = target;
      address.value = target.href;
      separate.href = target.href;
      applySandbox(target);
      frame.src = target.href;
      saveUrl(target.href);
      refreshTabs();
      persistTabs();
      updateStatus();
    }

    function showNoteForm() {
      const first = elements[0];
      summary.textContent = elements.length > 1
        ? label(`Выбрано элементов: ${elements.length}`, `Elements selected: ${elements.length}`)
        : [first?.url, first?.selector].filter(Boolean).join(' · ');
      manual.hidden = Boolean(first?.selector);
      if (moreBtn) moreBtn.hidden = elements.length >= MAX_ELEMENTS;
      form.hidden = false;
      comment.focus();
    }

    function addElement(reference) {
      if (elements.length >= MAX_ELEMENTS) return;
      elements.push(reference);
      showNoteForm();
    }

    function armSameOrigin(doc) {
      if (picking?.document === doc) return;
      releaseDocument();
      const baselineScroll = doc.documentElement.scrollHeight;
      const controller = new doc.defaultView.AbortController();
      picking = { controller, document: doc, cursor: doc.documentElement.style.cursor, baselineScroll };
      doc.documentElement.style.cursor = 'crosshair';
      marker.setAttribute('aria-pressed', 'true');
      const move = event => {
        const target = doc.elementFromPoint(event.clientX, event.clientY);
        if (!target || overlay?.contains(target) || overlayLabel?.contains(target)) return hideOverlay();
        showOverlay(target, doc);
        if (doc.documentElement.scrollHeight !== baselineScroll) baselineScroll = doc.documentElement.scrollHeight;
      };
      doc.addEventListener('mousemove', move, { passive: true, signal: controller.signal });
      doc.addEventListener('click', event => {
        if (event.target?.nodeType !== 1) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        addElement(core.buildElementReference(event.target, doc.defaultView));
        stopPicking();
      }, { capture: true, signal: controller.signal });
      doc.addEventListener('keydown', event => {
        if (event.key === 'Escape') stopPicking();
        if (event.key === 'Enter' && !event.shiftKey && form.hidden === false) form.requestSubmit();
      }, { signal: controller.signal });
    }

    function armBridge() {
      if (!bridgeReady || !bridgeNonce) {
        updateStatus();
        return;
      }
      selecting = true;
      marker.setAttribute('aria-pressed', 'true');
      postToFrame('start');
    }

    function armPicker() {
      const mode = pageMode();
      if (mode === 'board') {
        let doc;
        try { doc = frame.contentDocument; } catch {}
        if (!doc?.body) return;
        selecting = true;
        armSameOrigin(doc);
        return;
      }
      if (mode === 'loopback') armBridge();
    }

    function togglePicker() {
      if (busy || !url) return;
      if (selecting) { stopPicking(); return; }
      if (elements.length && form.hidden === false) return;
      const mode = pageMode();
      if (mode === 'external') { elements = [{ url: url.href }]; showNoteForm(); return; }
      selecting = true;
      armPicker();
    }

    window.addEventListener('message', event => {
      const parsed = core.acceptBoardMessage(event, { activeFrameWindow: frame?.contentWindow, expectedNonce: bridgeNonce });
      if (!parsed) return;
      const kind = parsed.type.slice(core.ANNOTATE_PROTOCOL.length + 1);
      if (kind === 'hello') {
        bridgeReady = true;
        updateStatus();
        return;
      }
      if (kind === 'picked' && parsed.payload) {
        selecting = false;
        marker.setAttribute('aria-pressed', 'false');
        addElement(parsed.payload);
      } else if (kind === 'cancel') stopPicking();
    });

    marker.addEventListener('click', event => {
      event.stopPropagation();
      togglePicker();
    });

    moreBtn?.addEventListener('click', () => {
      if (elements.length >= MAX_ELEMENTS) return;
      selecting = true;
      armPicker();
    });

    copyBridge?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(BRIDGE_SNIPPET.replace('7090', boardPort()));
        status.textContent = label('Строка скопирована.', 'Line copied.');
      } catch {
        status.textContent = label('Не удалось скопировать.', 'Could not copy.');
      }
    });

    destField?.addEventListener('change', () => persistDestination(activeTab));

    newTab.addEventListener('click', () => { if (tabs.length < 8) addTab(''); });
    back.addEventListener('click', () => {
      if (!activeTab || activeTab.index < 1) return;
      activeTab.index -= 1;
      open(activeTab.history[activeTab.index], true);
    });
    forward.addEventListener('click', () => {
      if (!activeTab || activeTab.index >= activeTab.history.length - 1) return;
      activeTab.index += 1;
      open(activeTab.history[activeTab.index], true);
    });
    reload.addEventListener('click', () => {
      if (!activeTab?.url) return;
      clearNote();
      try { frame.contentWindow.location.reload(); }
      catch { frame.src = activeTab.url.href; }
    });
    host.querySelector('[data-chats-browser-form]').addEventListener('submit', event => {
      event.preventDefault();
      event.stopPropagation();
      if (busy) return;
      try { open(address.value); }
      catch { status.textContent = label('Проверьте адрес страницы.', 'Check the page address.'); }
    });
    form.querySelector('[data-browser-note-cancel]').addEventListener('click', clearNote);
    form.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey && event.target === comment) {
        event.preventDefault();
        form.requestSubmit();
      }
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const text = comment.value.trim();
      if (!elements.length || !text || busy) return;
      const blocks = elements.map((item, index) => {
        if (!item.selector) return '';
        const lines = [
          elements.length > 1 ? `#${index + 1}` : '',
          label('Страница: ', 'Page: ') + item.url,
          label('Селектор: ', 'Selector: ') + item.selector,
          item.text && label('Текст на странице: ', 'Page text: ') + item.text,
          item.snippet && label('Фрагмент HTML:\n', 'HTML fragment:\n') + item.snippet,
          item.box && label('Рамка: ', 'Box: ') + `x=${item.box.x}, y=${item.box.y}, w=${item.box.width}, h=${item.box.height}; viewport ${item.box.viewportWidth}×${item.box.viewportHeight}; dpr ${item.box.devicePixelRatio}`,
          item.styles && label('Стили: ', 'Styles: ') + Object.entries(item.styles).map(([k, v]) => `${k}: ${v}`).join('; '),
          label('Исходник: ', 'Source: ') + `${item.sourceFile || 'unknown'}:${item.sourceLine || 'unknown'}`,
        ].filter(Boolean);
        return lines.join('\n');
      }).filter(Boolean);
      const lines = [label('Замечание из браузера', 'Browser annotation'), ...blocks, label('Замечание: ', 'Note: ') + text];
      busy = true;
      const submit = form.querySelector('[type=submit]');
      submit.disabled = true;
      const destination = destField?.value === 'meta' ? 'meta' : 'chat';
      try {
        if (!await sendNote(lines.join('\n'), { destination })) throw new Error('busy');
        clearNote();
        status.textContent = label('Замечание отправлено в чат архитектора.', 'Note sent to the architect chat.');
      } catch { status.textContent = label('Не удалось отправить. Попробуйте ещё раз.', 'Could not send. Try again.'); }
      finally { busy = false; submit.disabled = false; }
    });

    document.addEventListener('keydown', event => {
      if (event.defaultPrevented) return;
      const browserVisible = host.closest('[data-chats-workspace-view="browser"]') && !host.closest('[hidden]');
      if (!browserVisible) return;
      if (event.ctrlKey && event.shiftKey && (event.key === 'D' || event.key === 'd')) {
        event.preventDefault();
        togglePicker();
      } else if (event.altKey && event.shiftKey && (event.key === 'A' || event.key === 'a')) {
        event.preventDefault();
        togglePicker();
      }
    });

    let saved;
    try { saved = JSON.parse(restoredTabs || 'null'); } catch {}
    const urls = Array.isArray(saved?.urls) ? saved.urls.slice(0, 8) : [];
    if (urls.length) {
      urls.forEach((entry, index) => addTab(entry, index === 0 ? frame : null));
      activateTab(tabs[Math.max(0, Math.min(tabs.length - 1, Number(saved.active) || 0))]);
    } else {
      try { addTab(initialUrl, frame); }
      catch { addTab('/galaxy/', frame); }
    }
  }

  globalThis.VabesChatsBrowser = { mount, iframeSandbox, isLoopbackHost: core.isLoopbackHost };
  document.addEventListener('DOMContentLoaded', () => globalThis.syncChatsBrowser?.(), { once: true });
})();