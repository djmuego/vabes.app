/* Shared browser/Node capture geometry and one-frame lifecycle. No voice ownership. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VabesChatCaptureCore = Object.freeze(api);
})(globalThis, () => {
  const fail = code => Object.assign(new Error(code), { code });
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const DESTINATION_FIELDS = ['project', 'thread', 'chatId', 'architect', 'channel', 'model', 'revision'];
  function destinationKey(value) {
    return JSON.stringify(DESTINATION_FIELDS.map(key => String(value?.[key] || '')));
  }
  function pinDestination(value) {
    if (DESTINATION_FIELDS.some(key => !value?.[key] || typeof value[key] !== 'string')) throw fail('destination-unavailable');
    return Object.freeze(Object.fromEntries(DESTINATION_FIELDS.map(key => [key, value[key]])));
  }
  function contentBounds(box, width, height) {
    if (![box?.left, box?.top, box?.width, box?.height, width, height].every(Number.isFinite) || Math.min(box.width, box.height, width, height) <= 0) throw fail('invalid-bounds');
    const scale = Math.min(box.width / width, box.height / height);
    return { left: box.left + (box.width - width * scale) / 2, top: box.top + (box.height - height * scale) / 2, width: width * scale, height: height * scale };
  }
  function imagePoint(point, bounds, width, height) {
    if (![point?.x, point?.y].every(Number.isFinite)) throw fail('invalid-point');
    // Both pointer coordinates and getBoundingClientRect are CSS pixels. DPR must not be applied again.
    return { x: clamp((point.x - bounds.left) * width / bounds.width, 0, width), y: clamp((point.y - bounds.top) * height / bounds.height, 0, height) };
  }
  function cropRect(start, end, box, width, height) {
    const bounds = contentBounds(box, width, height);
    const a = imagePoint(start, bounds, width, height), b = imagePoint(end, bounds, width, height);
    if (Math.abs(a.x - b.x) < 1 || Math.abs(a.y - b.y) < 1) throw fail('empty-crop');
    const x = Math.floor(Math.min(a.x, b.x)), y = Math.floor(Math.min(a.y, b.y));
    return { x, y, width: Math.ceil(Math.max(a.x, b.x)) - x, height: Math.ceil(Math.max(a.y, b.y)) - y };
  }
  function safeContext(value = {}) {
    const text = (v, limit) => typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').slice(0, limit) : '';
    let url = null;
    try { const parsed = new URL(value.url); if (['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password) url = parsed.origin + parsed.pathname; } catch {}
    const source = text(value.source, 512);
    return { section: text(value.section, 80) || null, url, selector: text(value.selector, 500) || null,
      source: source && !/^(?:[\\/]|[a-z]:)|(?:^|[\\/])\.\.(?:[\\/]|$)/i.test(source) ? source : null,
      line: Number.isSafeInteger(value.line) && value.line > 0 && value.line < 10000000 ? value.line : null };
  }
  function stopStream(stream) {
    for (const track of stream?.getTracks?.() || []) { try { track.stop(); } catch {} }
  }
  function abortable(promise, signal, onLate) {
    if (!signal) return promise;
    return new Promise((resolve, reject) => {
      const abort = () => reject(fail('capture-cancelled'));
      if (signal.aborted) abort();
      else signal.addEventListener('abort', abort, { once: true });
      Promise.resolve(promise).then(value => {
        signal.removeEventListener('abort', abort);
        if (signal.aborted) { onLate?.(value); reject(fail('capture-cancelled')); }
        else resolve(value);
      }, error => { signal.removeEventListener('abort', abort); reject(error); });
    });
  }
  async function captureFrame(options = {}) {
    const { mediaDevices, document, signal, secure = globalThis.isSecureContext, activated = globalThis.navigator?.userActivation?.isActive } = options;
    if (!secure || !document?.hasFocus?.() || !activated || !mediaDevices?.getDisplayMedia) throw fail('capture-unsupported');
    if (signal?.aborted) throw fail('capture-cancelled');
    let stream, frame;
    try {
      // Invoke synchronously before the first await to retain the click's transient activation.
      const request = mediaDevices.getDisplayMedia({ video: { displaySurface: 'browser' }, audio: false,
        preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude', monitorTypeSurfaces: 'exclude' });
      stream = await abortable(request, signal, stopStream);
      const tracks = stream.getVideoTracks();
      if (tracks.length !== 1 || tracks[0].getSettings?.().displaySurface !== 'browser') throw fail('tab-unverified');
      let handle = null;
      try { handle = tracks[0].getCaptureHandle?.() || null; } catch {}
      frame = await abortable(options.decodeFrame(stream, signal), signal, value => value?.dispose?.());
      if (!frame?.width || !frame?.height || frame.width > 16384 || frame.height > 16384 || frame.width * frame.height > 32000000) throw fail('frame-too-large');
      return { ...frame, handle };
    } catch (error) {
      frame?.dispose?.();
      if (error?.name === 'NotAllowedError' || error?.name === 'AbortError') throw fail('capture-cancelled');
      throw error;
    } finally { stopStream(stream); }
  }
  // Composer image input: same PNG limits as the server contract (chat-image-png.mjs IMAGE_LIMITS).
  const LIMITS = Object.freeze({ bytes: 4 * 1024 * 1024, side: 4096, pixels: 8000000 });
  function isImageFile(file) {
    if (!file) return false;
    return /^image\/(?:png|jpeg|webp|gif)$/i.test(file.type || '') || (!file.type && /\.(?:png|jpe?g|webp|gif)$/i.test(file.name || ''));
  }
  function imageFileFromClipboard(data) {
    for (const file of data?.files || []) if (isImageFile(file)) return file;
    for (const item of data?.items || []) {
      if (item?.kind !== 'file' || !/^image\//i.test(item.type || '')) continue;
      const file = item.getAsFile?.();
      if (isImageFile(file)) return file;
    }
    return null;
  }
  function fitImage(width, height, limits = LIMITS) {
    if (![width, height].every(n => Number.isFinite(n) && n > 0)) throw fail('invalid-image');
    const scale = Math.min(1, limits.side / Math.max(width, height), Math.sqrt(limits.pixels / (width * height)));
    return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
  }
  /** Decode any supported raster file and re-encode as a bounded PNG. DOM work is injected so Node tests need no browser. */
  async function encodePng(file, { createBitmap, render, limits = LIMITS } = {}) {
    if (!isImageFile(file)) throw fail('unsupported-image-type');
    let bitmap;
    try { bitmap = await createBitmap(file); } catch { throw fail('invalid-image'); }
    try {
      const base = fitImage(bitmap?.width, bitmap?.height, limits);
      for (let attempt = 0; attempt < 6; attempt++) {
        const factor = 0.75 ** attempt, width = Math.max(1, Math.floor(base.width * factor)), height = Math.max(1, Math.floor(base.height * factor));
        const out = await render(bitmap, width, height);
        if (out.size <= limits.bytes) return { mime: 'image/png', base64: out.base64, blob: out.blob, width, height, bytes: out.size };
      }
      throw fail('image-too-large');
    } finally { bitmap?.close?.(); }
  }
  return { fail, clamp, destinationKey, pinDestination, contentBounds, imagePoint, cropRect, safeContext, stopStream, abortable, captureFrame, isImageFile, imageFileFromClipboard, fitImage, encodePng, LIMITS };
});
