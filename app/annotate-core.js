(() => {
  const ANNOTATE_PROTOCOL = 'vabes-annotate';
  const STYLE_PROPS = ['display', 'position', 'font-size', 'font-weight', 'line-height', 'color', 'background-color', 'padding', 'margin', 'border-radius', 'gap'];
  const ANNOTATE_TEXT_LIMIT = 200;
  const ANNOTATE_HTML_LIMIT = 1000;
  const ANNOTATE_MAX_ELEMENTS = 5;

  function cssEscape(value) {
    if (typeof CSS !== 'undefined' && CSS.escape) return CSS.escape(value);
    return String(value).replace(/([ !"#$%&'()*+,./:;<=>?@[\\\]^`{|}~])/g, '\\$1');
  }

  function buildCssSelector(element, doc) {
    const steps = [];
    for (let node = element; node && node !== doc.body && node.nodeType === 1; node = node.parentElement) {
      const id = node.id ? '#' + cssEscape(node.id) : '';
      if (id && doc.querySelectorAll(id).length === 1) { steps.unshift(id); break; }
      const peers = [...node.parentElement?.children || []].filter(peer => peer.tagName === node.tagName);
      steps.unshift(node.localName + (peers.length > 1 ? `:nth-of-type(${peers.indexOf(node) + 1})` : ''));
    }
    return steps.join(' > ') || 'body';
  }

  function trimVisibleText(element) {
    return String(element?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, ANNOTATE_TEXT_LIMIT);
  }

  function trimOuterHtml(element) {
    if (!element?.cloneNode) return '';
    const snippet = element.cloneNode(false);
    for (const attr of [...snippet.attributes || []]) {
      if (!['id', 'class', 'role', 'aria-label', 'data-testid', 'data-source-file', 'data-source-line'].includes(attr.name)) snippet.removeAttribute(attr.name);
    }
    const text = trimVisibleText(element);
    if (element.children?.length === 0 && !['script', 'style', 'textarea', 'input'].includes(element.localName)) snippet.textContent = text;
    return snippet.outerHTML.slice(0, ANNOTATE_HTML_LIMIT);
  }

  function readSourceHint(element) {
    const fromData = element?.closest?.('[data-source-file]');
    if (fromData?.dataset?.sourceFile) {
      return { file: String(fromData.dataset.sourceFile), line: fromData.dataset.sourceLine ? String(fromData.dataset.sourceLine) : 'unknown' };
    }
    const fiber = element?._debugSource || element?.__reactFiber$alternate?._debugSource;
    if (fiber?.fileName) return { file: String(fiber.fileName), line: fiber.lineNumber != null ? String(fiber.lineNumber) : 'unknown' };
    const vnode = element?.__vueParentComponent;
    const vueFile = vnode?.type?.__file || vnode?.ctx?.$?.type?.__file;
    if (vueFile) return { file: String(vueFile), line: 'unknown' };
    return { file: 'unknown', line: 'unknown' };
  }

  function readComputedStyles(view, element) {
    const styles = {};
    if (!view?.getComputedStyle || !element) return styles;
    const computed = view.getComputedStyle(element);
    for (const key of STYLE_PROPS) styles[key] = computed.getPropertyValue(key) || '';
    return styles;
  }

  function readElementBox(element, view) {
    const rect = element.getBoundingClientRect();
    return {
      x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height),
      viewportWidth: view?.innerWidth || 0, viewportHeight: view?.innerHeight || 0, devicePixelRatio: view?.devicePixelRatio || 1,
    };
  }

  function buildElementReference(element, view) {
    const doc = element?.ownerDocument;
    if (!doc || !element) throw new Error('missing-element');
    const source = readSourceHint(element);
    const v = view || doc.defaultView;
    return {
      url: doc.location?.href || '',
      selector: buildCssSelector(element, doc),
      text: trimVisibleText(element),
      snippet: trimOuterHtml(element),
      sourceFile: source.file,
      sourceLine: source.line,
      box: readElementBox(element, v),
      styles: readComputedStyles(v, element),
    };
  }

  function messageType(kind) {
    return `${ANNOTATE_PROTOCOL}:${kind}`;
  }

  function isLoopbackHost(hostname) {
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  }

  function boardPortFromLocation(loc) {
    return String(loc?.port || '80');
  }

  function isLocalBoardOrigin(origin, boardPort) {
    if (!origin) return false;
    try {
      const url = new URL(origin);
      if (!['http:', 'https:'].includes(url.protocol)) return false;
      if (!isLoopbackHost(url.hostname)) return false;
      const port = url.port || (url.protocol === 'https:' ? '443' : '80');
      return port === String(boardPort);
    } catch { return false; }
  }

  function shouldBridgeAcceptParent(event, boardPort) {
    return isLocalBoardOrigin(event?.origin, boardPort);
  }

  function iframeSandboxAttribute(url, boardOrigin, boardPort) {
    let parsed;
    try { parsed = url instanceof URL ? url : new URL(url); } catch { return 'allow-scripts allow-forms allow-popups'; }
    if (parsed.origin === boardOrigin) return null;
    if (isLoopbackHost(parsed.hostname)) {
      const port = parsed.port || '80';
      if (port !== String(boardPort)) return 'allow-scripts allow-forms allow-popups allow-same-origin allow-modals';
    }
    return 'allow-scripts allow-forms allow-popups';
  }

  function parseAnnotateMessage(data) {
    if (!data || typeof data !== 'object') return null;
    const type = String(data.type || '');
    if (!type.startsWith(`${ANNOTATE_PROTOCOL}:`)) return null;
    return { type, nonce: data.nonce, payload: data.payload };
  }

  function acceptBoardMessage(event, { activeFrameWindow, expectedNonce }) {
    if (!event?.data || event.source !== activeFrameWindow) return null;
    const parsed = parseAnnotateMessage(event.data);
    if (!parsed || !expectedNonce || parsed.nonce !== expectedNonce) return null;
    return parsed;
  }

  function generateNonce(cryptoLike = globalThis.crypto) {
    const bytes = new Uint8Array(16);
    if (!cryptoLike?.getRandomValues) throw new Error('crypto-unavailable');
    cryptoLike.getRandomValues(bytes);
    return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function frameTargetOrigin(frame, base = globalThis.location) {
    try {
      const src = frame?.src || frame?.getAttribute?.('src');
      if (!src) return '';
      return new URL(src, base?.href || base?.origin || 'http://127.0.0.1/').origin;
    } catch { return ''; }
  }

  function isLoopbackDevUrl(url, boardOrigin, boardPort) {
    if (!url) return false;
    try {
      const parsed = url instanceof URL ? url : new URL(url);
      if (parsed.origin === boardOrigin) return false;
      if (!isLoopbackHost(parsed.hostname)) return false;
      return (parsed.port || '80') !== String(boardPort);
    } catch { return false; }
  }

  globalThis.VabesAnnotateCore = Object.freeze({
    ANNOTATE_PROTOCOL, ANNOTATE_TEXT_LIMIT, ANNOTATE_HTML_LIMIT, ANNOTATE_MAX_ELEMENTS, STYLE_PROPS,
    buildCssSelector, buildElementReference, readSourceHint, messageType, isLoopbackHost,
    boardPortFromLocation, isLocalBoardOrigin, shouldBridgeAcceptParent, iframeSandboxAttribute,
    parseAnnotateMessage, acceptBoardMessage, generateNonce, frameTargetOrigin, isLoopbackDevUrl,
  });
})();