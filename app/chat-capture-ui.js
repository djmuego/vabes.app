/* One-frame browser-tab attachment composer. Integration owns voice and chat routing. */
(() => {
  const C = globalThis.VabesChatCaptureCore;
  const messages = {
    'capture-unsupported': 'Захват вкладки недоступен в этом окне. Откройте Vabes в поддерживаемом браузере.',
    'capture-cancelled': 'Захват отменён. Разговор продолжается.',
    'tab-unverified': 'Нужна именно вкладка браузера. Экран или окно не захватываются.',
    'frame-too-large': 'Кадр слишком большой. Уменьшите размер вкладки и повторите.',
    'frame-unavailable': 'Не удалось получить кадр вкладки. Попробуйте ещё раз.',
    'empty-crop': 'Выделите прямоугольную область изображения.',
    'image-dimensions': 'Область слишком большая. Выберите меньший фрагмент.',
    'image-too-large': 'Изображение больше 4 МБ. Выберите меньший фрагмент.',
    'image-input-unsupported': 'Изображения не поддерживаются этим подключением. Черновик сохранён; выберите поддерживаемое подключение и явно обновите получателя.',
    'destination-changed': 'Получатель изменился. Проверьте закреплённый чат или явно выберите текущий.',
    'destination-unavailable': 'Текущий чат пока не имеет постоянного идентификатора. Откройте именованный чат.',
    'delivery-unknown': 'Результат отправки пока неизвестен. Проверьте статус — повторное сообщение не создаётся.',
    'image-integration-unavailable': 'Отправка изображений ещё не подключена в этом окне. Черновик сохранён.',
    'request-conflict': 'Этот идентификатор уже связан с другой отправкой. Черновик сохранён.',
    'unsupported-image-type': 'Поддерживаются изображения PNG, JPEG, WebP и GIF.',
    'unsupported-image-encoding': 'Этот вариант PNG не поддерживается. Сохраните изображение как обычный PNG.',
    'invalid-image': 'Не удалось прочитать изображение.',
  };
  function statusText(error) { return messages[error?.code || error?.error || error?.message] || 'Не удалось отправить изображение. Черновик сохранён.'; }
  function installStyles() {
    if (document.getElementById('chat-capture-styles')) return;
    const style = document.createElement('style'); style.id = 'chat-capture-styles';
    style.textContent = `
.vabes-capture{position:fixed;z-index:190;right:16px;bottom:72px;display:flex;flex-direction:column;gap:12px;width:min(760px,calc(100vw - 32px));max-height:calc(100dvh - 110px);padding:16px;overflow:auto;border:1px solid var(--line,#353535);border-radius:12px;background:var(--card,#202020);color:var(--ink,#f1efea);font:13px/1.5 var(--sans,"Segoe UI",sans-serif);box-shadow:0 12px 40px #0006}
.vabes-capture [hidden]{display:none!important}.vabes-capture header{display:flex;align-items:center;justify-content:space-between;gap:12px}.vabes-capture h2{margin:0;font-size:15px;font-weight:500}.vabes-capture p{margin:0;color:var(--mut,#a7a59f)}
.vabes-capture canvas{display:block;width:100%;height:min(46vh,420px);object-fit:contain;background:var(--bg,#181818);border-radius:6px;touch-action:none;cursor:crosshair}
.vabes-capture textarea{width:100%;resize:vertical;min-height:68px;padding:8px;border:1px solid var(--line,#353535);border-radius:6px;background:var(--bg,#181818);color:inherit;font:inherit}
.vabes-capture footer,.vabes-capture-edit-tools{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px}.vabes-capture button{border:1px solid var(--line,#353535);border-radius:6px;padding:6px 10px;background:transparent;color:inherit;font:inherit;cursor:pointer}.vabes-capture button:disabled{opacity:.45;cursor:default}.vabes-capture button:focus-visible,.vabes-capture canvas:focus-visible{outline:2px solid var(--mut,#a7a59f);outline-offset:2px}.vabes-capture button[data-capture-send]{background:var(--ink,#f1efea);color:var(--bg,#181818)}
.vabes-capture-target{overflow-wrap:anywhere;font-size:12px}.vabes-capture-status{min-height:20px;font-size:12px}.vabes-capture-edit{display:grid;gap:8px}
@media(max-width:480px){.vabes-capture{right:8px;bottom:64px;width:calc(100vw - 16px);padding:12px;gap:8px}.vabes-capture canvas{height:34vh}}
`;
    document.head.append(style);
  }
  async function decodeFrame(stream, signal) {
    const video = document.createElement('video'); video.muted = true; video.playsInline = true; video.srcObject = stream;
    let timer, callback;
    try {
      try {
        await C.abortable(Promise.race([video.play(), new Promise((_, reject) => { timer = setTimeout(() => reject(C.fail('frame-unavailable')), 8000); })]), signal);
      } finally { clearTimeout(timer); }
      await new Promise((resolve, reject) => {
        const done = error => { clearTimeout(timer); signal?.removeEventListener('abort', abort); video.onloadeddata = video.onerror = null; error ? reject(error) : resolve(); };
        const abort = () => done(C.fail('capture-cancelled'));
        timer = setTimeout(() => done(C.fail('frame-unavailable')), 8000);
        signal?.addEventListener('abort', abort, { once: true });
        video.onerror = () => done(C.fail('frame-unavailable'));
        if (signal?.aborted) return abort();
        if (video.requestVideoFrameCallback) callback = video.requestVideoFrameCallback(() => done());
        else if (video.readyState >= 2) done();
        else video.onloadeddata = () => done();
      });
      const width = video.videoWidth, height = video.videoHeight;
      if (!width || !height || width > 16384 || height > 16384 || width * height > 32000000) throw C.fail('frame-too-large');
      const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(video, 0, 0);
      return { canvas, width, height, dispose() { canvas.width = canvas.height = 0; } };
    } finally {
      clearTimeout(timer); if (callback !== undefined) video.cancelVideoFrameCallback?.(callback);
      video.pause(); video.srcObject = null; video.remove();
    }
  }
  async function api(token, operation, destination, payload) {
    const url = new URL('/api/chat-image' + (operation === 'send' || operation === 'status' ? '' : '/' + operation), location.origin);
    if (!payload) url.searchParams.set('destination', JSON.stringify(destination));
    if (operation === 'status') url.searchParams.set('id', destination.requestId);
    const response = await fetch(url, { method: payload ? 'POST' : 'GET', cache: 'no-store', headers: { 'x-loops-token': token, ...(payload ? { 'content-type': 'application/json' } : {}) }, body: payload ? JSON.stringify(payload) : undefined });
    let body;
    try { body = await response.json(); } catch { throw C.fail(operation === 'send' ? 'delivery-unknown' : 'image-integration-unavailable'); }
    if (!response.ok) throw Object.assign(C.fail(body.error || 'image-request-failed'), { response: body, httpStatus: response.status });
    return body;
  }
  function mount({ button, getDestination, getDestinationLabel = d => [d.project, d.thread, d.architect, 'чат ' + d.chatId.slice(0, 8)].join(' · '), getContext = () => ({}), token, onMessage = () => {}, onStatus = () => {}, transport = api,
    mediaDevices = navigator.mediaDevices, capture = C.captureFrame, decode = decodeFrame } = {}) {
    if (!C || !button || typeof getDestination !== 'function') throw new Error('Capture integration is incomplete');
    installStyles();
    let panel, draft, sequence = 0, controller, disposed = false, attempted = false, sending = false, frozenPayload = null;
    let canvas, status, send, retry, reselect, edit, comment, optional, reset, start, selection, paths = [], activePath, drawMarks = false;
    const selfHandle = 'vabes-capture-' + crypto.randomUUID();
    try { mediaDevices?.setCaptureHandleConfig?.({ handle: selfHandle, exposeOrigin: true, permittedOrigins: [location.origin] }); } catch {}
    function notify(text) { if (status && status.textContent !== text) status.textContent = text; onStatus(text); }
    function currentMatches() { try { return C.destinationKey(getDestination()) === C.destinationKey(draft?.destination); } catch { return false; } }
    function disposePixels() { draft?.frame?.dispose?.(); if (draft?.crop) draft.crop.width = draft.crop.height = 0; if (canvas) canvas.width = canvas.height = 0; }
    function close() {
      sequence++; controller?.abort(); controller = null; disposePixels(); panel?.remove(); panel = null; draft = null;
      frozenPayload = null; attempted = sending = false; button.disabled = false; button.focus();
    }
    function action(text, handler) { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', handler); return b; }
    function render() {
      panel = document.createElement('section'); panel.className = 'vabes-capture'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Снимок вкладки');
      const header = document.createElement('header'), title = document.createElement('h2'); title.textContent = 'Снимок вкладки';
      header.append(title, action('Закрыть', close));
      const target = document.createElement('p'); target.className = 'vabes-capture-target'; target.dataset.target = '1';
      canvas = document.createElement('canvas'); canvas.tabIndex = 0; canvas.setAttribute('aria-label', 'Выделите область. Стрелки — перемещение, Shift со стрелками — размер, Enter — обрезать.');
      status = document.createElement('p'); status.className = 'vabes-capture-status'; status.setAttribute('role', 'status');
      comment = document.createElement('textarea'); comment.placeholder = 'Комментарий необязателен'; comment.maxLength = 4000; comment.setAttribute('aria-label', 'Комментарий к изображению');
      optional = document.createElement('div'); optional.className = 'vabes-capture-edit'; optional.hidden = true;
      const controls = document.createElement('div'); controls.className = 'vabes-capture-edit-tools';
      const mark = action('Пометка карандашом', () => { drawMarks = !drawMarks; mark.setAttribute('aria-pressed', String(drawMarks)); }); mark.setAttribute('aria-pressed', 'false');
      controls.append(mark, action('Убрать пометки', () => { paths = []; paint(); })); optional.append(comment, controls);
      edit = action('Добавить комментарий / пометку', () => { optional.hidden = !optional.hidden; if (!optional.hidden) comment.focus(); });
      reset = action('Выбрать вкладку заново', () => { close(); void begin(); });
      reselect = action('Выбрать текущий чат', async () => {
        if (attempted || sending) return;
        try { draft.destination = C.pinDestination(getDestination()); draft.label = String(getDestinationLabel(draft.destination)); targetLabel(); await checkCapability();
          if (draft && !send.disabled && currentMatches()) { reselect.hidden = true; notify('Получатель обновлён. Можно отправить изображение.'); }
        }
        catch (error) { notify(statusText(error)); }
      });
      reselect.hidden = true;
      retry = action('Проверить статус', () => void reconcile()); retry.hidden = true;
      send = action('Отправить', () => void sendImage()); send.dataset.captureSend = '1'; send.disabled = true;
      const footer = document.createElement('footer'); footer.append(reset, reselect, edit, retry, send);
      panel.append(header, target, canvas, optional, status, footer); document.body.append(panel);
      panel.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); close(); } });
      canvas.addEventListener('pointerdown', event => {
        if (!draft || attempted || sending || event.button !== 0) return;
        if (draft.crop && !drawMarks) return;
        canvas.setPointerCapture(event.pointerId); start = { x: event.clientX, y: event.clientY };
        if (draft.crop) { if (paths.length >= 200) { start = null; return; } activePath = { points: [point(event)], width: 3 * canvas.width / C.contentBounds(canvas.getBoundingClientRect(), canvas.width, canvas.height).width }; paths.push(activePath); }
      });
      canvas.addEventListener('pointermove', event => {
        if (!start || !canvas.hasPointerCapture(event.pointerId)) return;
        if (draft.crop) { if (activePath.points.length < 4096) activePath.points.push(point(event)); }
        else { try { selection = C.cropRect(start, { x: event.clientX, y: event.clientY }, canvas.getBoundingClientRect(), canvas.width, canvas.height); } catch { selection = null; } }
        paint();
      });
      canvas.addEventListener('pointerup', event => {
        if (!start) return;
        if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
        if (!draft.crop) { try { selection = C.cropRect(start, { x: event.clientX, y: event.clientY }, canvas.getBoundingClientRect(), canvas.width, canvas.height); commitCrop(); } catch (error) { notify(statusText(error)); } }
        start = activePath = null;
      });
      canvas.addEventListener('pointercancel', () => { start = activePath = null; });
      canvas.addEventListener('keydown', event => {
        if (draft?.crop || attempted) return;
        const frame = draft?.frame; if (!frame) return;
        if (event.key.startsWith('Arrow')) {
          event.preventDefault(); selection ||= { x: Math.floor(frame.width / 4), y: Math.floor(frame.height / 4), width: Math.floor(frame.width / 2), height: Math.floor(frame.height / 2) };
          const axis = ['ArrowLeft','ArrowRight'].includes(event.key) ? 'x' : 'y', step = ['ArrowLeft','ArrowUp'].includes(event.key) ? -10 : 10;
          const size = axis === 'x' ? 'width' : 'height';
          if (event.shiftKey) selection[size] = C.clamp(selection[size] + step, 1, frame[size] - selection[axis]);
          else selection[axis] = C.clamp(selection[axis] + step, 0, frame[size] - selection[size]);
          paint();
        } else if (event.key === 'Enter' && selection) { event.preventDefault(); try { commitCrop(); } catch (error) { notify(statusText(error)); } }
      });
      targetLabel();
    }
    function targetLabel() { panel.querySelector('[data-target]').textContent = 'Получатель: ' + draft.label + ' · ' + draft.destination.model; }
    function point(event) { return C.imagePoint({ x: event.clientX, y: event.clientY }, C.contentBounds(canvas.getBoundingClientRect(), canvas.width, canvas.height), canvas.width, canvas.height); }
    function paint() {
      const base = draft?.crop || draft?.frame?.canvas; if (!base || !canvas) return;
      const ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(base, 0, 0);
      ctx.strokeStyle = '#e3645e'; ctx.lineCap = ctx.lineJoin = 'round';
      for (const line of paths.slice(0, 200)) {
        ctx.lineWidth = line.width; ctx.beginPath(); line.points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
      }
      if (!draft.crop && selection) { ctx.lineWidth = 2 * canvas.width / C.contentBounds(canvas.getBoundingClientRect(), canvas.width, canvas.height).width; ctx.strokeStyle = '#d6c4a5'; ctx.strokeRect(selection.x, selection.y, selection.width, selection.height); }
    }
    function commitCrop() {
      if (!selection?.width || !selection?.height) throw C.fail('empty-crop');
      if (selection.width > 4096 || selection.height > 4096 || selection.width * selection.height > 8000000) throw C.fail('image-dimensions');
      const cropped = document.createElement('canvas'); cropped.width = selection.width; cropped.height = selection.height;
      cropped.getContext('2d').drawImage(draft.frame.canvas, selection.x, selection.y, selection.width, selection.height, 0, 0, selection.width, selection.height);
      draft.frame.dispose(); draft.frame = null; draft.crop = cropped;
      canvas.width = cropped.width; canvas.height = cropped.height; selection = null; paint();
      notify('Область выбрана. Можно отправить без комментария.'); void checkCapability();
    }
    async function checkCapability() {
      const epoch = sequence, pinned = draft?.destination; if (!pinned) return;
      send.disabled = true;
      try {
        const result = await transport(token, 'capability', pinned);
        if (epoch !== sequence || !draft || C.destinationKey(pinned) !== C.destinationKey(draft.destination)) return;
        if (!currentMatches()) throw C.fail('destination-changed');
        if (!result.supported) throw C.fail(result.error || 'image-input-unsupported');
        send.disabled = !draft.crop || attempted || sending;
      } catch (error) { if (epoch === sequence) { reselect.hidden = !['destination-changed', 'image-input-unsupported'].includes(error.code); notify(statusText(error)); } }
    }
    async function begin() {
      if (disposed || draft) return;
      const epoch = ++sequence;
      try {
        const destination = C.pinDestination(getDestination()); controller = new AbortController();
        // No network await precedes capture: the picker belongs to this click.
        const request = capture({ mediaDevices, document, signal: controller.signal, decodeFrame: decode });
        request.catch(() => {});
        draft = { destination, label: String(getDestinationLabel(destination)), frame: null, crop: null, context: { section: C.safeContext(getContext()).section, url: null, selector: null, source: null, line: null } };
        attempted = sending = false; frozenPayload = null; paths = []; selection = null; drawMarks = false;
        render(); button.disabled = true; notify('Выберите вкладку браузера. Звук не захватывается.');
        const frame = await request;
        if (epoch !== sequence || !draft) { frame.dispose(); return; }
        draft.frame = frame;
        if (frame.handle?.origin === location.origin && frame.handle?.handle === selfHandle) draft.context = C.safeContext({ ...getContext(), url: location.href });
        canvas.width = frame.width; canvas.height = frame.height; paint(); canvas.focus();
        notify('Выделите область на кадре. Захват уже остановлен.'); void checkCapability();
      } catch (error) { if (epoch === sequence) { close(); onStatus(statusText(error)); } }
    }
    async function sendImage() {
      if (sending || attempted || !draft?.crop) return;
      const epoch = sequence;
      if (!currentMatches()) { notify(messages['destination-changed']); send.disabled = true; reselect.hidden = false; return; }
      sending = true; send.disabled = true;
      try {
        const capability = await transport(token, 'capability', draft.destination);
        if (epoch !== sequence) return;
        if (!capability.supported) throw C.fail(capability.error || 'image-input-unsupported');
        if (!currentMatches()) throw C.fail('destination-changed');
        paint();
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (epoch !== sequence) return;
        if (!blob || blob.size > 4 * 1024 * 1024) throw C.fail('image-too-large');
        const base64 = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1]); reader.onerror = () => reject(C.fail('invalid-image')); reader.readAsDataURL(blob); });
        if (epoch !== sequence) return;
        if (!currentMatches()) throw C.fail('destination-changed');
        frozenPayload = { requestId: crypto.randomUUID(), destination: draft.destination, comment: comment.value.trim(), context: draft.context, image: { mime: 'image/png', base64 } };
        attempted = true; edit.disabled = comment.disabled = reset.disabled = reselect.disabled = true;
        optional.querySelectorAll('button').forEach(b => { b.disabled = true; });
        notify('Отправляем изображение…');
        const result = await transport(token, 'send', draft.destination, frozenPayload);
        if (epoch !== sequence) return;
        accept(result);
      } catch (error) {
        if (epoch !== sequence) return;
        if (attempted && ['image-input-unsupported', 'destination-changed', 'executor-unavailable', 'image-too-large', 'image-dimensions', 'invalid-image'].includes(error.code)) {
          attempted = false; frozenPayload = null; edit.disabled = comment.disabled = reset.disabled = reselect.disabled = false;
          optional.querySelectorAll('button').forEach(b => { b.disabled = false; });
          notify(statusText(error));
        } else if (attempted) { retry.hidden = false; notify(messages['delivery-unknown']); }
        else notify(statusText(error));
      } finally { if (epoch === sequence) { sending = false; if (!attempted) void checkCapability(); } }
    }
    function accept(result) {
      if (result.requestId !== frozenPayload?.requestId) throw C.fail('delivery-unknown');
      if (result.ok && result.state === 'delivered') { onMessage(result); close(); onStatus('Изображение отправлено в закреплённый чат.'); }
      else { retry.hidden = false; notify(statusText(result)); }
    }
    async function reconcile() {
      if (!frozenPayload || sending) return;
      const epoch = sequence; sending = true; retry.disabled = true;
      try {
        let result;
        try { result = await transport(token, 'status', { ...frozenPayload.destination, requestId: frozenPayload.requestId }); }
        catch (error) {
          if (error.httpStatus !== 404) throw error;
          // The same immutable request ID/body may be retried; the server still reserves it atomically.
          result = await transport(token, 'send', frozenPayload.destination, frozenPayload);
        }
        if (epoch === sequence) accept(result);
      } catch (error) { if (epoch === sequence) notify(statusText(error)); }
      finally { if (epoch === sequence) { sending = false; retry.disabled = false; } }
    }
    function onClick(event) { event.preventDefault(); event.stopPropagation(); void begin(); }
    function dispose() { disposed = true; close(); button.removeEventListener('click', onClick); window.removeEventListener('pagehide', close); }
    button.addEventListener('click', onClick); window.addEventListener('pagehide', close);
    return { dispose, rebind(next) { if (!next || next === button) return; button.removeEventListener('click', onClick); button = next; button.addEventListener('click', onClick); button.disabled = !!draft; }, destinationChanged() { if (draft && !currentMatches()) { send.disabled = true; reselect.hidden = false; notify(messages['destination-changed']); } }, get active() { return !!draft; } };
  }
  // api/statusText are shared with the chat composer so there is one image transport and one message table.
  globalThis.VabesChatCapture = Object.freeze({ mount, decodeFrame, api, statusText });
})();
