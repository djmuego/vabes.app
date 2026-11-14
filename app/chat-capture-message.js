/* Render a stored image message without inline image bytes, token URLs, or HTML interpolation. */
(() => {
  function mount(host, { message, destination, token, fetchImage = fetch } = {}) {
    if (message?.kind !== 'image' || !message.attachment?.id) throw new Error('Expected an image message');
    let disposed = false, objectUrl = null;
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
        objectUrl = URL.createObjectURL(blob); image.src = objectUrl; status.textContent = deliveryText;
        image.onerror = () => { status.textContent = 'Не удалось показать изображение.'; };
      } catch (error) {
        if (!disposed) { image.hidden = true; status.textContent = error.message === 'expired' ? 'Срок хранения изображения истёк.' : 'Изображение недоступно.'; }
      }
    }
    void load();
    return { dispose() { disposed = true; controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); image.removeAttribute('src'); host.replaceChildren(); } };
  }
  globalThis.VabesChatCaptureMessage = Object.freeze({ mount });
})();
