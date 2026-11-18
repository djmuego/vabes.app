/* Render a stored image message without inline image bytes, token URLs, or HTML interpolation. */
(() => {
  /** Full-size viewer. It owns a private object URL so a chat re-render cannot blank it. */
  function openFull(blob, opener = document.activeElement) {
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    const overlay = document.createElement('div'); overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-modal', 'true'); overlay.setAttribute('aria-label', 'Изображение');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:300;display:grid;place-items:center;padding:24px;background:rgba(0,0,0,.82);cursor:zoom-out';
    const full = document.createElement('img'); full.alt = 'Изображение из чата'; full.src = url; full.style.cssText = 'max-width:100%;max-height:100%;object-fit:contain;border-radius:6px;background:var(--bg,#181818)';
    const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Закрыть'; close.style.cssText = 'position:absolute;top:16px;right:16px;border:1px solid var(--line,#353535);border-radius:6px;padding:6px 10px;background:var(--card,#202020);color:var(--ink,#f1efea);font:13px var(--sans,"Segoe UI",sans-serif);cursor:pointer';
    function dismiss() { document.removeEventListener('keydown', onKey, true); overlay.remove(); URL.revokeObjectURL(url); opener?.focus?.(); }
    function onKey(event) { if (event.key === 'Escape') { event.stopPropagation(); dismiss(); } }
    overlay.addEventListener('click', event => { if (event.target !== full) dismiss(); });
    close.addEventListener('click', dismiss);
    document.addEventListener('keydown', onKey, true);
    overlay.append(full, close); document.body.append(overlay); close.focus();
    return { dismiss };
  }
  function mount(host, { message, destination, token, fetchImage = fetch } = {}) {
    if (message?.kind !== 'image' || !message.attachment?.id) throw new Error('Expected an image message');
    let disposed = false, objectUrl = null, imageBlob = null;
    const controller = new AbortController();
    const figure = document.createElement('figure'); figure.style.cssText = 'margin:0;display:grid;gap:8px;max-width:100%';
    const image = document.createElement('img'); image.alt = 'Фрагмент вкладки'; image.style.cssText = 'display:block;max-width:100%;max-height:360px;object-fit:contain;border-radius:6px';
    const caption = document.createElement('figcaption'); caption.textContent = message.text || ''; caption.hidden = !message.text;
    const deliveryText = ({ pending: 'Отправка ещё не подтверждена.', unknown: 'Доставка не подтверждена. Проверьте статус отправки.', rejected: 'Изображение не отправлено.' })[message.deliveryState] || '';
    const status = document.createElement('small'); status.setAttribute('role', 'status'); status.textContent = message.attachment.expired ? 'Срок хранения изображения истёк.' : 'Открываем изображение…';
    figure.append(image, caption, status); host.replaceChildren(figure); host.dataset.messageId = message.id;
    async function load() {
      if (message.attachment.expired) { image.hidden = true; return; }
      const url = new URL('/api/chat-image/content', location.origin);
      url.searchParams.set('destination', JSON.stringify(destination)); url.searchParams.set('id', message.attachment.id);
      try {
        const response = await fetchImage(url, { headers: { 'x-loops-token': token }, cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error(response.status === 410 ? 'expired' : 'unavailable');
        const blob = await response.blob();
        if (disposed) return;
        if (blob.type !== 'image/png' || blob.size > 4 * 1024 * 1024) throw new Error('unavailable');
        imageBlob = blob; objectUrl = URL.createObjectURL(blob); image.src = objectUrl; status.textContent = deliveryText;
        image.style.cursor = 'zoom-in'; image.tabIndex = 0; image.setAttribute('role', 'button'); image.setAttribute('aria-label', 'Открыть изображение полностью');
        const open = () => { if (imageBlob) openFull(imageBlob, image); };
        image.addEventListener('click', open);
        image.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); } });
        image.onerror = () => { status.textContent = 'Не удалось показать изображение.'; };
      } catch (error) {
        if (!disposed) { image.hidden = true; status.textContent = error.message === 'expired' ? 'Срок хранения изображения истёк.' : 'Изображение недоступно.'; }
      }
    }
    void load();
    return { dispose() { disposed = true; controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); image.removeAttribute('src'); host.replaceChildren(); } };
  }
  globalThis.VabesChatCaptureMessage = Object.freeze({ mount, openFull });
})();
