(() => {
  const PROJECT = /^[a-z0-9_-]{1,64}$/i;
  const HANDLE = /^[a-z0-9][a-z0-9._:-]{0,127}$/i;
  const IMAGES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
  let nextEntry = 0;

  function mount({ host, listHost, fetchPreview, captureContext, restoreContext, language = 'ru', win = window }) {
    if (!(host instanceof HTMLElement) || !(listHost instanceof HTMLElement) ||
        typeof fetchPreview !== 'function' || typeof captureContext !== 'function' ||
        typeof restoreContext !== 'function') throw new TypeError('Materials viewer requires its host, list and callbacks');
    const tr = (ru, en) => language === 'en' ? en : ru;
    const backButton = document.createElement('button');
    backButton.type = 'button';
    backButton.className = 'project-materials-viewer-back';
    backButton.textContent = tr('← К материалам', '← Back to Materials');
    const heading = document.createElement('strong');
    heading.className = 'project-materials-viewer-title';
    const header = document.createElement('header');
    header.append(backButton, heading);
    const body = document.createElement('div');
    body.className = 'project-materials-viewer-body';
    body.setAttribute('aria-live', 'polite');
    host.classList.add('project-materials-viewer');
    host.setAttribute('role', 'region');
    host.setAttribute('aria-label', tr('Просмотр документа проекта', 'Project document preview'));
    host.replaceChildren(header, body);
    host.hidden = true;

    let active = false;
    let entry = null;
    let context = null;
    let previousFocus = null;
    let previousScroll = 0;
    let previousHistoryState = null;
    let request = null;
    let sequence = 0;
    let destroyed = false;

    function note(message) {
      const p = document.createElement('p');
      p.setAttribute('role', 'status');
      p.textContent = message;
      body.replaceChildren(p);
    }
    function close() {
      if (!active) return;
      sequence++;
      request?.abort();
      request = null;
      active = false;
      entry = null;
      previousHistoryState = null;
      host.hidden = true;
      listHost.hidden = false;
      const returnTo = context;
      context = null;
      restoreContext(returnTo);
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
      listHost.scrollTop = previousScroll;
      previousFocus = null;
    }
    function onPopState() {
      if (active && win.history.state?.vabesMaterialsViewer !== entry) close();
    }
    function back() {
      if (!active || destroyed) return;
      if (win.history.state?.vabesMaterialsViewer === entry) win.history.back();
      else close();
    }
    function onKeyDown(event) {
      if (active && event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        back();
      }
    }
    function clearOwnedHistoryEntry() {
      const state = win.history.state;
      if (!active || !state || typeof state !== 'object' || state.vabesMaterialsViewer !== entry) return;
      const next = { ...state };
      delete next.vabesMaterialsViewer;
      win.history.replaceState(Object.keys(next).length ? next : previousHistoryState, '', win.location.href);
    }
    backButton.addEventListener('click', back);
    host.addEventListener('keydown', onKeyDown);
    win.addEventListener('popstate', onPopState);

    async function open({ projectId, item } = {}) {
      if (active || destroyed) return false;
      const captured = captureContext();
      if (!PROJECT.test(projectId || '') || captured?.projectId !== projectId || captured?.section !== 'materials') return false;
      const priorState = win.history.state;
      if (priorState && typeof priorState === 'object' && Object.hasOwn(priorState, 'vabesMaterialsViewer')) return false;
      context = captured;
      previousFocus = document.activeElement;
      previousScroll = listHost.scrollTop;
      active = true;
      entry = `materials-${win.crypto?.randomUUID?.() || `${Date.now()}-${++nextEntry}`}`;
      previousHistoryState = priorState;
      const historyState = priorState && typeof priorState === 'object' && !Array.isArray(priorState)
        ? { ...priorState, vabesMaterialsViewer: entry } : { vabesMaterialsViewer: entry };
      try { win.history.pushState(historyState, '', win.location.href); }
      catch { active = false; entry = null; context = null; previousFocus = null; previousHistoryState = null; return false; }
      listHost.hidden = true;
      host.hidden = false;
      heading.textContent = String(item?.title || tr('Документ', 'Document'));
      note(tr('Открываем документ…', 'Opening document…'));
      backButton.focus();
      const handle = item?.open?.kind === 'file' ? item.open.id : null;
      if ((item?.projectId && item.projectId !== projectId) || typeof handle !== 'string' || !HANDLE.test(handle)) {
        note(tr('Файл больше недоступен. Вернитесь к материалам и обновите список.',
          'This file is no longer available. Return to Materials and refresh the list.'));
        return true;
      }
      const current = ++sequence;
      request = new AbortController();
      try {
        const result = await fetchPreview({ projectId, openId: handle, signal: request.signal });
        if (!active || current !== sequence) return true;
        if (result?.ok === false || result?.status >= 400) throw Object.assign(new Error(result?.error || 'not-found'), { status: result?.status });
        if (result?.kind === 'text' && typeof result.text === 'string' && result.text.length <= 512 * 1024) {
          const pre = document.createElement('pre');
          pre.textContent = result.text;
          body.replaceChildren(pre);
        } else if (result?.kind === 'image' && IMAGES.has(result.mime) &&
                   typeof result.base64 === 'string' && result.base64.length <= 6 * 1024 * 1024 &&
                   /^[A-Za-z0-9+/]*={0,2}$/.test(result.base64)) {
          const img = document.createElement('img');
          img.src = `data:${result.mime};base64,${result.base64}`;
          img.alt = heading.textContent;
          body.replaceChildren(img);
        } else {
          note(tr('Предпросмотр этого документа недоступен.', 'This document cannot be previewed.'));
        }
      } catch (error) {
        if (active && current === sequence) note(error?.status === 403
          ? tr('Нет доступа к документу. Вернитесь к материалам и выберите другой файл.',
            'Access was denied. Return to Materials and choose another file.')
          : error?.status === 404 || error?.message === 'not-found'
            ? tr('Файл больше недоступен. Вернитесь к материалам и обновите список.',
              'This file is no longer available. Return to Materials and refresh the list.')
            : tr('Не удалось открыть документ. Вернитесь к материалам и попробуйте ещё раз.',
              'Could not open the document. Return to Materials and try again.'));
      } finally {
        if (current === sequence) request = null;
      }
      return true;
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      clearOwnedHistoryEntry();
      close();
      win.removeEventListener('popstate', onPopState);
      backButton.removeEventListener('click', back);
      host.removeEventListener('keydown', onKeyDown);
    }
    return { open, back, destroy, isOpen: () => active };
  }

  globalThis.VabesProjectMaterialsViewer = { mount };
})();
