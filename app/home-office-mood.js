/* Office mood: work suppresses comedy; mixed lets some tease; idle is full Sims social. Skeleton-only verbs. */
(() => {
  'use strict';
  if (globalThis.VabesHomeOfficeMood) return;

  const STORAGE = 'vabes.home.office-mood.v1';
  const MODES = Object.freeze(['auto', 'work', 'mixed', 'play']);

  function readMode() {
    try {
      const raw = globalThis.localStorage?.getItem(STORAGE);
      return MODES.includes(raw) ? raw : 'auto';
    } catch {
      return 'auto';
    }
  }

  function writeMode(mode) {
    const next = MODES.includes(mode) ? mode : 'auto';
    try { globalThis.localStorage?.setItem(STORAGE, next); } catch { /* preference is best-effort */ }
    return next;
  }

  function fromData(data) {
    const lanes = Array.isArray(data?.lanes) ? data.lanes : [];
    const working = lanes.filter((lane) => lane?.state === 'working').length;
    const total = lanes.length;
    if (working <= 0) return 'play';
    if (total > 0 && working / total >= .7) return 'work';
    return 'mixed';
  }

  function resolve(data, forced = readMode()) {
    const mode = forced === 'auto' ? fromData(data) : forced;
    return {
      mode,
      forced: forced !== 'auto',
      social: mode !== 'work',
      comedy: mode === 'play',
      tease: mode === 'play' || mode === 'mixed',
      labelRu: mode === 'work' ? 'Пашут' : mode === 'mixed' ? 'Кто пашет — кто стебётся' : 'Sims · угорают',
      labelEn: mode === 'work' ? 'Working' : mode === 'mixed' ? 'Mixed' : 'Sims play',
    };
  }

  function mount(stage, options = {}) {
    if (!stage?.isConnected) return null;
    const doc = stage.ownerDocument;
    const actions = options.actions || stage.closest('.vfh-root')?.querySelector('.vfh-head-actions');
    let forced = readMode();
    let current = resolve(options.data, forced);
    const chip = doc.createElement('button');
    chip.type = 'button';
    chip.className = 'vfh-office-mood';
    chip.dataset.officeMood = current.mode;
    chip.style.cssText = 'font:11px Inter,sans-serif;padding:7px 10px;border:1px solid #9a886055;border-radius:8px;background:#1c221d;color:#e8dcc0;cursor:pointer';
    function paint() {
      chip.dataset.officeMood = current.mode;
      chip.textContent = current.labelRu;
      chip.title = 'Режим офиса: работа глушит приколы, в покое — Sims-стеб';
      chip.setAttribute('aria-label', chip.title);
      stage.dataset.officeMood = current.mode;
      stage.dataset.officeSocial = String(current.social);
      stage.dataset.officeComedy = String(current.comedy);
      globalThis.document?.dispatchEvent?.(new CustomEvent('vabes-home-office-mood', { detail: { ...current } }));
    }
    chip.addEventListener('click', () => {
      const i = MODES.indexOf(forced);
      forced = writeMode(MODES[(i + 1) % MODES.length]);
      current = resolve(options.data, forced);
      paint();
    });
    actions?.append?.(chip);
    paint();
    return {
      get state() { return current; },
      update(data) {
        options.data = data;
        current = resolve(data, forced);
        paint();
        return current;
      },
      destroy() { chip.remove(); delete stage.dataset.officeMood; delete stage.dataset.officeSocial; delete stage.dataset.officeComedy; },
    };
  }

  globalThis.VabesHomeOfficeMood = Object.freeze({ mount, resolve, fromData, modes: MODES, storageKey: STORAGE });
})();
