(() => {
  function browserUrl(raw) {
    const input = String(raw || '').trim();
    if (!input) throw new Error('empty address');
    const resolved = input.startsWith('/') || /^https?:\/\//i.test(input)
      ? new URL(input, location.origin) : new URL('https://' + input);
    if (!['http:', 'https:'].includes(resolved.protocol) || resolved.username || resolved.password) throw new Error('invalid address');
    return resolved;
  }

  function elementReference(element) {
    const doc = element.ownerDocument;
    const steps = [];
    for (let node = element; node && node !== doc.body; node = node.parentElement) {
      const id = node.id && '#' + CSS.escape(node.id);
      if (id && doc.querySelectorAll(id).length === 1) { steps.unshift(id); break; }
      const peers = [...node.parentElement?.children || []].filter(peer => peer.tagName === node.tagName);
      steps.unshift(node.localName + (peers.length > 1 ? ':nth-of-type(' + (peers.indexOf(node) + 1) + ')' : ''));
    }
    const text = String(element.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    const snippet = element.cloneNode(false);
    for (const attr of [...snippet.attributes]) {
      if (!['id', 'class', 'role', 'aria-label', 'data-testid'].includes(attr.name)) snippet.removeAttribute(attr.name);
    }
    if (element.children.length === 0 && !['script', 'style', 'textarea', 'input'].includes(element.localName)) snippet.textContent = text;
    const source = element.closest('[data-source-file]');
    return {
      url: doc.location.href, selector: steps.join(' > ') || 'body', text,
      source: source?.dataset.sourceFile || '', line: source?.dataset.sourceLine || '',
      snippet: snippet.outerHTML.slice(0, 1000),
    };
  }

  function mount(host, { language, initialUrl, saveUrl, sendNote, restoredTabs, saveTabs }) {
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
    let url, note, marked, picking, selecting = false, busy = false;
    const tabs = [];
    let activeTab = null;

    function tabName(tab) {
      if (!tab.url) return label('Новая вкладка', 'New tab');
      return tab.url.host + (tab.url.pathname === '/' ? '' : tab.url.pathname.slice(0, 22));
    }

    function persistTabs() {
      saveTabs?.(JSON.stringify({ urls: tabs.map(tab => tab.url?.href || ''), active: tabs.indexOf(activeTab) }));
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
      status.textContent = !url
        ? label('Введите адрес страницы.', 'Enter a page address.')
        : url.origin === location.origin
          ? label('Аннотировать: выберите элемент на странице.', 'Annotate: select an element on the page.')
          : label('Для внешнего сайта добавьте замечание к адресу. Некоторые сайты запрещают встраивание.',
            'Add a note to the external address. Some sites block embedding.');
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
      if (tab === activeTab && selecting) armDocument();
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

    function releaseDocument() {
      if (picking) {
        picking.controller.abort();
        picking.document.documentElement.style.cursor = picking.cursor;
        picking = null;
      }
    }

    function stopPicking() {
      selecting = false;
      releaseDocument();
      marker.setAttribute('aria-pressed', 'false');
    }

    function unmark() {
      if (marked) {
        marked.element.style.outline = marked.outline;
        marked.element.style.outlineOffset = marked.offset;
        marked = null;
      }
    }

    function clearNote() {
      stopPicking();
      unmark();
      note = null;
      form.hidden = true;
      comment.value = '';
      manual.value = '';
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
      if (target.origin === location.origin) frame.removeAttribute('sandbox');
      else frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups');
      frame.src = target.href;
      saveUrl(target.href);
      refreshTabs();
      persistTabs();
      status.textContent = target.origin === location.origin
        ? label('Карандаш позволяет отметить элемент на странице.', 'Use the pencil to mark an element on this page.')
        : label('Для внешнего сайта можно добавить замечание к адресу. Если страница не открылась, откройте её отдельно.',
          'Add a note to an external address. If the page cannot load here, open it separately.');
    }

    function showNote(reference) {
      note = reference;
      summary.textContent = [reference.url, reference.selector].filter(Boolean).join(' · ');
      manual.hidden = Boolean(reference.selector);
      form.hidden = false;
      comment.focus();
    }

    function armDocument() {
      let doc;
      try { doc = frame.contentDocument; } catch {}
      if (!doc?.body || doc.location?.origin !== location.origin || picking?.document === doc) return;
      releaseDocument();
      const controller = new doc.defaultView.AbortController();
      picking = { controller, document: doc, cursor: doc.documentElement.style.cursor };
      doc.documentElement.style.cursor = 'crosshair';
      marker.setAttribute('aria-pressed', 'true');
      status.textContent = label('Щёлкните по элементу, который хотите отметить.', 'Click the element you want to mark.');
      doc.addEventListener('click', event => {
        if (event.target?.nodeType !== 1) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const element = event.target;
        const reference = elementReference(element);
        stopPicking();
        marked = { element, outline: element.style.outline, offset: element.style.outlineOffset };
        element.style.outline = '2px solid #d7b77e';
        element.style.outlineOffset = '2px';
        showNote(reference);
      }, { capture: true, signal: controller.signal });
      doc.addEventListener('keydown', event => { if (event.key === 'Escape') stopPicking(); }, { signal: controller.signal });
    }

    marker.addEventListener('click', event => {
      if (marker.dataset.captureReady === '1') return;
      event.stopPropagation();
      if (selecting) { stopPicking(); return; }
      if (note || busy || !url) return;
      if (url.origin !== location.origin) { showNote({ url: url.href }); return; }
      selecting = true;
      marker.setAttribute('aria-pressed', 'true');
      status.textContent = label('Щёлкните по элементу, который хотите отметить.', 'Click the element you want to mark.');
      armDocument();
    });

    newTab.addEventListener('click', () => {
      if (tabs.length >= 8) return;
      addTab('');
    });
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
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const text = comment.value.trim();
      if (!note || !text || busy) return;
      const lines = [
        label('Замечание из браузера', 'Browser annotation'),
        label('Страница: ', 'Page: ') + note.url,
        (note.selector || manual.value.trim()) && label('Элемент: ', 'Element: ') + (note.selector || manual.value.trim()),
        note.source && label('Исходник: ', 'Source: ') + note.source + (note.line ? ':' + note.line : ''),
        note.text && label('Текст на странице: ', 'Page text: ') + note.text,
        note.snippet && label('Фрагмент HTML:\n', 'HTML fragment:\n') + note.snippet,
        label('Замечание: ', 'Note: ') + text,
      ].filter(Boolean);
      busy = true;
      const submit = form.querySelector('[type=submit]');
      submit.disabled = true;
      try {
        if (!await sendNote(lines.join('\n'))) throw new Error('busy');
        clearNote();
        status.textContent = label('Замечание отправлено в чат архитектора.', 'Note sent to the architect chat.');
      } catch { status.textContent = label('Не удалось отправить. Попробуйте ещё раз.', 'Could not send. Try again.'); }
      finally { busy = false; submit.disabled = false; }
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

  globalThis.VabesChatsBrowser = { mount };
  document.addEventListener('DOMContentLoaded', () => globalThis.syncChatsBrowser?.(), { once: true });
})();
