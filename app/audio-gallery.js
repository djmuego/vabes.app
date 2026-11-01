/* Searchable bird-voice profiles. Selection is silent; Apply and Preview are explicit. */
(() => {
  'use strict';
  if (globalThis.VabesAudioGallery) return;
  const ROLES = ['event', 'attention', 'alert', 'success', 'flight'];
  const STORE = 'vabes.audioGallery.v1';
  const PROFILE_VISUALS = ['natural', 'robot', 'hologram'];
  const PROFILE_KINDS = [['Природная', 'Natural'], ['Киберсова', 'Cyber owl'], ['Голограмма', 'Hologram']];
  const SAFE_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
  const ROLE_TEXT = {
    event: ['Обычное событие', 'Event'], attention: ['Нужен ответ', 'Needs your answer'],
    alert: ['Проблема', 'Problem'], success: ['Готово', 'Success'], flight: ['Полёт', 'Flight']
  };
  const doc = globalThis.document;
  const clone = value => JSON.parse(JSON.stringify(value));
  const plain = value => !!value && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
  const validId = value => typeof value === 'string' && value.length <= 80 && SAFE_ID.test(value);
  const bounded = (value, max = 1) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max;
  const exactKeys = (object, keys) => plain(object) && Object.keys(object).length === keys.length && keys.every(key => Object.hasOwn(object, key));
  const builtin = id => id === 'custom' || ROLES.some(role => id === 'owl-' + role || id === 'system-' + role);
  function validateProfile(value) {
    if (!exactKeys(value, ['name', 'soundAssignments', 'roleVolumes', 'idleSound']) || typeof value.name !== 'string' || !value.name.trim() || value.name.length > 60) throw new TypeError('Invalid audio profile');
    if (!exactKeys(value.soundAssignments, ROLES) || !ROLES.every(role => validId(value.soundAssignments[role]))) throw new TypeError('Invalid sound assignments');
    if (!exactKeys(value.roleVolumes, ROLES) || !ROLES.every(role => bounded(value.roleVolumes[role]))) throw new TypeError('Invalid role volume');
    const idle = value.idleSound;
    if (!exactKeys(idle, ['enabled', 'clipId', 'volume', 'intervalSeconds']) || typeof idle.enabled !== 'boolean' || !(idle.clipId === null || validId(idle.clipId)) || !bounded(idle.volume, .25) || !Number.isInteger(idle.intervalSeconds) || idle.intervalSeconds < 60 || idle.intervalSeconds > 900 || idle.enabled && !idle.clipId) throw new TypeError('Invalid quiet-idle settings');
    return clone(value);
  }
  function currentAssignments() {
    const current = globalThis.VabesDashboard?.status?.soundAssignments || {};
    return Object.fromEntries(ROLES.map(role => [role, validId(current[role]) ? current[role] : 'owl-' + role]));
  }
  function makeProfile(index, assignments = currentAssignments()) {
    return {name: 'Сова ' + (index + 1), soundAssignments: {...assignments}, roleVolumes: Object.fromEntries(ROLES.map(role => [role, 1])), idleSound: {enabled: false, clipId: null, volume: .08, intervalSeconds: 180}};
  }
  let saved = [0, 1, 2].map(index => makeProfile(index)), active = 0, restored = false, restoreWarning = false;
  try {
    const raw = globalThis.localStorage?.getItem(STORE);
    if (raw) {
      const stored = JSON.parse(raw);
      if (!exactKeys(stored, ['version', 'active', 'profiles']) || stored.version !== 1 || !Number.isInteger(stored.active) || stored.active < 0 || stored.active > 2 || !Array.isArray(stored.profiles) || stored.profiles.length !== 3) throw new TypeError('Invalid saved gallery');
      saved = stored.profiles.map(validateProfile); active = stored.active; restored = true;
    }
  } catch { restoreWarning = true; }
  let drafts = saved.map(clone), viewed = active, target = 'event', opened = false, loading = false, saving = false, loaded = false;
  let entries = [], entryMap = new Map(), error = null, query = '', speciesFilter = '', roleFilter = '', quietOnly = false, limit = 40;
  let dialog, ui, mountCard, observer, languageObserver, opener, request, loadTask, previewId = null, previewPending = false, previewTimer;
  let feedback = null, partial = false, intervalInvalid = false, firstOpen = true, language = doc?.documentElement?.lang === 'en' ? 'en' : 'ru';
  const tr = (ru, en) => language === 'en' ? en : ru;
  const roleName = role => ROLE_TEXT[role]?.[language === 'en' ? 1 : 0] || role;
  const profileName = index => tr('Сова ' + (index + 1), 'Owl ' + (index + 1));
  const dirty = index => JSON.stringify(drafts[index]) !== JSON.stringify(saved[index]);
  const anyDirty = () => drafts.some((_, index) => dirty(index));
  const localized = value => typeof value === 'string' ? value : value?.[language] || value?.ru || value?.en || '';
  const cleanText = (value, fallback = '', max = 160) => typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : fallback;
  function clipName(id) {
    const entry = entryMap.get(id);
    if (entry) return localized(entry.name);
    if (id === 'custom') return tr('Твой WAV в Windows-виджете', 'Your WAV in the Windows widget');
    for (const role of ROLES) {
      if (id === 'owl-' + role) return tr('Фирменная сова · ', 'Original owl · ') + roleName(role);
      if (id === 'system-' + role) return tr('Системный · ', 'System · ') + roleName(role);
    }
    return id ? tr('Запись недоступна · ', 'Clip unavailable · ') + id : tr('Запись не выбрана', 'No clip selected');
  }
  function normalizeEntry(raw) {
    if (!plain(raw) || !validId(raw.id) || builtin(raw.id) || raw.family !== 'bird' || !ROLES.includes(raw.role) || !bounded(raw.durationSeconds, 30) || raw.durationSeconds <= 0) return null;
    const pair = (value, fallback) => ({ru: cleanText(value?.ru, fallback), en: cleanText(value?.en, fallback)});
    const species = pair(raw.species, raw.id);
    species.latin = cleanText(raw.species?.latin, '', 120);
    const roles = Array.isArray(raw.roles) ? raw.roles.filter(role => ROLES.includes(role)) : [];
    return {id: raw.id, family: 'bird', name: pair(raw.name, raw.id), species, role: raw.role, roles: [...new Set([raw.role, ...roles])], tags: Array.isArray(raw.tags) ? [...new Set(raw.tags.filter(tag => tag === 'quiet' || tag === 'idle'))] : [], durationSeconds: raw.durationSeconds, speciesKey: species.latin || species.en || species.ru};
  }
  const element = (tag, className, parent, text) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  };
  function button(className, parent, text, action) {
    const node = element('button', className, parent, text); node.type = 'button';
    if (action) node.addEventListener('click', action);
    return node;
  }
  function installStyle() {
    if (doc.getElementById('vabes-audio-gallery-style')) return;
    const style = element('style'); style.id = 'vabes-audio-gallery-style';
    style.textContent = `
      .vag-entry{display:flex;align-items:center;gap:14px;border:1px solid #d6c4a533;border-radius:12px;padding:16px;margin:16px 0 20px;background:linear-gradient(110deg,#d6c4a509,transparent);color:var(--ink,#eee9df)}.vag-entry-icon{width:38px;height:38px;display:grid;place-items:center;flex:none;border:1px solid #d6c4a533;border-radius:12px;color:#d6c4a5;font:22px/1 serif}.vag-entry-copy{flex:1;min-width:0}.vag-entry h3{font:500 13px/1.5 Inter,'Segoe UI',sans-serif;margin:0 0 3px}.vag-entry p{font:11px/1.6 Inter,'Segoe UI',sans-serif;color:var(--mut,#aaa99f);margin:0}.vag-open{flex:none}
      #vabesAudioGallery{--vag-gold:#d6c4a5;--vag-ink:#efece4;--vag-muted:#a7aba0;--vag-line:#ffffff13;color-scheme:dark;color:var(--vag-ink);background:#1c1f1c;border:1px solid #d6c4a537;border-radius:18px;padding:0;width:min(1160px,calc(100vw - 48px));max-width:none;height:min(850px,calc(100dvh - 48px));max-height:calc(100dvh - 48px);box-shadow:0 28px 110px #0009;font:12px/1.5 Inter,'Segoe UI',sans-serif;overflow:hidden;isolation:isolate}#vabesAudioGallery::backdrop{background:#080c0bd9;backdrop-filter:blur(7px)}#vabesAudioGallery *{box-sizing:border-box}#vabesAudioGallery button,#vabesAudioGallery input,#vabesAudioGallery select{font:inherit}#vabesAudioGallery button{cursor:pointer}#vabesAudioGallery button:disabled{cursor:default;opacity:.48}#vabesAudioGallery :is(button,input,select):focus-visible{outline:2px solid var(--vag-gold);outline-offset:3px}#vabesAudioGallery [hidden]{display:none!important}
      .vag-shell{height:100%;display:flex;flex-direction:column}.vag-head{padding:24px 28px 18px;display:flex;align-items:flex-start;gap:20px;border-bottom:1px solid var(--vag-line)}.vag-title-wrap{flex:1;min-width:0}.vag-kicker{font:9px/1.5 var(--mono,monospace);letter-spacing:.14em;color:var(--vag-gold);margin:0 0 7px}.vag-title{font-size:25px;font-weight:500;letter-spacing:-.04em;line-height:1.2;margin:0 0 9px}.vag-description{margin:0;max-width:670px;color:var(--vag-muted);font-size:11px;line-height:1.6}.vag-close{font:24px/1 Inter!important;background:transparent;color:#c7c8bd;border:0;border-radius:8px;padding:4px 8px;margin:-4px -8px 0 0}.vag-master{display:inline-flex;align-items:center;gap:6px;color:#a7aba0;font-size:10px;margin-top:11px}.vag-master:before{content:'';width:5px;height:5px;border-radius:50%;background:#9f9c8d}.vag-master[data-enabled=true]:before{background:#9bc7b0}
      .vag-profiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;padding:16px 28px;background:#ffffff02}.vag-profile{position:relative;display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--vag-line);border-radius:11px;background:#ffffff02;text-align:left;color:var(--vag-ink)}.vag-profile[aria-pressed=true]{border-color:#d6c4a579;background:#d6c4a50a}.vag-profile-number{display:grid;place-items:center;flex:none;width:28px;height:28px;border:1px solid #d6c4a52a;border-radius:50%;font:11px/1 var(--mono,monospace);color:var(--vag-gold)}.vag-profile-name{font-size:12px;display:block}.vag-profile-state{font-size:9px;color:var(--vag-muted);display:block;margin-top:3px}.vag-profile-dirty{position:absolute;width:4px;height:4px;border-radius:50%;background:var(--vag-gold);right:11px;top:12px}
      .vag-profile-copy{min-width:0}.vag-profile-portrait{position:relative;display:block;flex:none;width:52px;height:52px;border:1px solid #d6c4a526;border-radius:10px;background:linear-gradient(145deg,#d6c4a511,#8bc9dc08)}.vag-profile-art{display:block;width:100%;height:100%;padding:2px}.vag-profile-art svg{display:block;width:100%;height:100%;pointer-events:none}.vag-profile-portrait .vag-profile-number{position:absolute;right:-3px;bottom:-3px;width:16px;height:16px;font-size:7px;background:var(--vag-bg,#20211f)}.vag-profile-kind{display:block;font-size:9px;color:var(--vag-gold);margin-top:3px}@media(max-width:640px){.vag-profile{flex-direction:column;align-items:flex-start}.vag-profile-portrait{width:40px;height:40px}.vag-profile-kind{font-size:8px}}
      .vag-body{display:grid;grid-template-columns:minmax(0,1fr) 304px;min-height:0;flex:1;overflow:hidden}.vag-library{display:flex;flex-direction:column;min-width:0;min-height:0;padding:18px 20px 0 28px;border-right:1px solid var(--vag-line)}.vag-library-heading{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px}.vag-library-heading h3,.vag-side h3{font-weight:500;font-size:12px;letter-spacing:-.01em;margin:0}.vag-count{font:10px/1.4 var(--mono,monospace);color:var(--vag-muted)}.vag-search-label{display:block;font-size:10px;color:var(--vag-muted);margin-bottom:6px}.vag-search{width:100%;min-width:0;background:#12171375;border:1px solid #ffffff20;border-radius:9px;color:var(--vag-ink);padding:10px 12px;font-size:12px!important}.vag-search::placeholder{color:#7f867b}.vag-filters{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;margin:9px 0}.vag-filter{min-width:0;width:100%;padding:8px 10px;border:1px solid var(--vag-line);border-radius:8px;background:#242923;color:var(--vag-ink);font-size:10px!important}.vag-quiet{display:flex;align-items:center;gap:7px;font-size:10px;color:var(--vag-muted);cursor:pointer;margin:2px 0 12px}.vag-quiet input{accent-color:var(--vag-gold)}.vag-results-scroll{overflow:auto;min-height:0;padding:3px 5px 20px 0;scrollbar-width:thin;scrollbar-color:#65705a #0000}.vag-results{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;align-content:start}.vag-clip{min-width:0;border:1px solid var(--vag-line);border-radius:11px;background:linear-gradient(125deg,#2b3029,#242923);padding:13px}.vag-clip[data-selected=true]{border-color:#d6c4a56b;background:linear-gradient(125deg,#34392e,#292e25)}.vag-clip-species{display:block;color:#c7b997;font-size:9px;line-height:1.45;min-height:13px}.vag-clip h4{font-size:12px;line-height:1.5;font-weight:500;margin:6px 0 4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.vag-clip-latin{font-size:9px;color:#8c9688;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block;min-height:14px}.vag-clip-meta{display:flex;align-items:center;gap:6px;margin:9px 0 12px;flex-wrap:wrap;color:#a7afa0;font:9px/1.4 var(--mono,monospace);min-height:16px}.vag-tag{border:1px solid #aab99425;border-radius:4px;padding:1px 5px;font:8px/1.4 Inter,sans-serif;color:#a9c0a3}.vag-clip-actions{display:flex;gap:7px}.vag-btn{border:1px solid #ffffff22;border-radius:8px;padding:8px 11px;background:#ffffff03;color:var(--vag-ink);font:500 10px/1.5 Inter,'Segoe UI',sans-serif;transition:border-color .16s,background .16s}.vag-btn:hover{border-color:#d6c4a572;background:#d6c4a50a}.vag-btn--preview{flex:1;display:flex;justify-content:center;align-items:center;gap:7px}.vag-play-symbol{color:var(--vag-gold);font-size:9px}.vag-btn--select{border-color:#c7b48c56;color:#e0d1b2}.vag-more{display:block;margin:13px auto 0}.vag-empty{grid-column:1/-1;text-align:center;padding:38px 16px;border:1px dashed #ffffff16;border-radius:12px;color:var(--vag-muted);font-size:11px;line-height:1.8}.vag-empty strong{display:block;color:var(--vag-ink);font-size:13px;font-weight:500;margin-bottom:6px}.vag-retry{margin-top:12px}
      .vag-side{overflow:auto;min-height:0;padding:18px 18px 20px;scrollbar-width:thin;scrollbar-color:#65705a #0000}.vag-side-note{font-size:10px;line-height:1.6;color:var(--vag-muted);margin:6px 0 15px}.vag-role{border:1px solid var(--vag-line);border-radius:9px;background:#ffffff02;padding:10px 11px;margin:0 0 8px}.vag-role[data-target=true]{border-color:#d6c4a572;background:#d6c4a507}.vag-role-button{display:block;width:100%;border:0;background:transparent;color:var(--vag-ink);padding:0;text-align:left}.vag-role-button strong{display:block;font:500 11px/1.5 Inter,sans-serif}.vag-role-button span{display:block;font:9px/1.6 Inter,sans-serif;color:#b7ad93;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.vag-role-volume{display:flex;align-items:center;gap:8px;margin-top:9px}.vag-role-volume input{flex:1;min-width:0;accent-color:var(--vag-gold);height:12px}.vag-role-volume output{font:9px/1.4 var(--mono,monospace);min-width:30px;text-align:right;color:#aeb6a5}.vag-reset{background:none;border:0;padding:0;color:#b8ad93;font:10px/1.5 Inter!important;text-align:left;margin:1px 0 19px}.vag-idle{border-top:1px solid var(--vag-line);padding-top:16px;margin-top:1px}.vag-idle-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.vag-idle-head input{accent-color:var(--vag-gold);width:16px;height:16px}.vag-idle-choose{display:block;width:100%;text-align:left;margin:10px 0;font-size:10px!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.vag-idle[data-target=true] .vag-idle-choose{border-color:#d6c4a579}.vag-idle-label{display:flex;align-items:center;justify-content:space-between;font-size:9px;color:var(--vag-muted);gap:9px;margin-top:11px}.vag-idle-range{width:100%;accent-color:var(--vag-gold);height:15px;margin:7px 0 0}.vag-idle-interval{max-width:112px;padding:5px 7px;color:var(--vag-ink);background:#252b23;border:1px solid var(--vag-line);border-radius:6px;font-size:9px!important}
      .vag-foot{border-top:1px solid var(--vag-line);background:#191d19;padding:14px 28px;display:flex;align-items:center;gap:16px;min-height:70px}.vag-feedback{flex:1;min-width:0;color:var(--vag-muted);font-size:10px;line-height:1.6}.vag-feedback[data-level=error]{color:#e1b497}.vag-feedback[data-level=success]{color:#a7c7aa}.vag-foot-actions{display:flex;gap:8px;flex:none}.vag-btn--apply{background:#d6c4a5;color:#28281e;border-color:#d6c4a5;font-size:11px;padding:10px 15px}.vag-btn--apply:hover{background:#e9d9b9;border-color:#e9d9b9}.vag-discard{font-size:10px}.vag-target-note{font-size:9px;line-height:1.5;color:#b7ab8e;margin:0 0 12px}.vag-target-line{display:grid;grid-template-columns:minmax(0,1fr) 132px;gap:5px 12px;align-items:center;margin:0 0 8px}.vag-target-line>.vag-search-label{grid-column:1/-1;margin-bottom:0}.vag-target-gain{margin:0}.vag-jump{display:none;border:0;background:none;color:#c7b997;font-size:9px;padding:0}.vag-loading{animation:vag-breathe 1.1s ease-in-out infinite alternate}@keyframes vag-breathe{to{opacity:.5}}
      @media(max-width:1000px){#vabesAudioGallery{width:calc(100vw - 28px);height:calc(100dvh - 28px);max-height:calc(100dvh - 28px)}.vag-head{padding:20px 22px 16px}.vag-profiles{padding:13px 22px}.vag-body{grid-template-columns:minmax(0,1fr) 280px}.vag-library{padding-left:22px;padding-right:15px}.vag-side{padding:18px 14px}.vag-results{grid-template-columns:1fr}.vag-foot{padding-inline:22px}.vag-description{max-width:550px}}
      @media(max-width:640px){.vag-entry{flex-wrap:wrap}.vag-entry .vag-open{width:100%}#vabesAudioGallery{width:calc(100vw - 16px);height:calc(100dvh - 16px);max-height:calc(100dvh - 16px);border-radius:13px}.vag-head{padding:18px 17px 14px}.vag-title{font-size:22px}.vag-description{font-size:10px}.vag-profiles{padding:12px 13px;gap:6px}.vag-profile{padding:10px 8px;gap:7px}.vag-profile-number{width:22px;height:22px;font-size:9px}.vag-profile-name{font-size:10px}.vag-profile-state{font-size:8px}.vag-body{display:flex;flex-direction:column;overflow:auto}.vag-library{overflow:visible;padding:14px 15px 0;border-right:0;flex:none}.vag-target-line{grid-template-columns:minmax(0,1fr) 95px;gap:5px 9px}.vag-jump{display:inline-block}.vag-results-scroll{overflow:visible;max-height:none;padding-right:0}.vag-results{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.vag-clip{padding:10px}.vag-clip h4{font-size:11px}.vag-clip-actions{flex-direction:column;gap:5px}.vag-clip-meta{font-size:8px}.vag-btn{font-size:9px;padding:7px 9px}.vag-clip-latin{font-size:8px}.vag-side{overflow:visible;padding:16px 15px 20px;border-top:1px solid var(--vag-line);flex:none}.vag-side-note{margin-bottom:11px}.vag-roles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.vag-role{margin:0}.vag-role-button strong{font-size:10px}.vag-role-button span{font-size:8px}.vag-foot{padding:12px 15px;gap:9px;align-items:stretch;flex-direction:column;min-height:97px}.vag-foot-actions{justify-content:space-between}.vag-foot-actions .vag-btn--apply{font-size:10px}.vag-feedback{font-size:9px;min-height:15px}.vag-discard{font-size:9px}.vag-master{font-size:9px}.vag-target-note{font-size:9px}.vag-library-heading{margin-bottom:10px}}
      @media(prefers-reduced-motion:reduce){.vag-loading{animation:none}#vabesAudioGallery .vag-btn{transition:none}}
    `;
    doc.head.appendChild(style);
  }
  function createDialog() {
    if (dialog || !doc) return;
    installStyle();
    dialog = element('dialog'); dialog.id = 'vabesAudioGallery';
    dialog.setAttribute('aria-labelledby', 'vag-title'); dialog.setAttribute('aria-describedby', 'vag-description'); dialog.setAttribute('data-user-content', '');
    const shell = element('div', 'vag-shell', dialog), head = element('header', 'vag-head', shell), titleWrap = element('div', 'vag-title-wrap', head);
    ui = {kicker: element('p', 'vag-kicker', titleWrap), title: element('h2', 'vag-title', titleWrap), description: element('p', 'vag-description', titleWrap), master: element('span', 'vag-master', titleWrap)};
    ui.title.id = 'vag-title'; ui.description.id = 'vag-description';
    ui.close = button('vag-close', head, '×', close); ui.close.setAttribute('data-gallery-action', 'close');
    const profiles = element('div', 'vag-profiles', shell); profiles.setAttribute('role', 'group');
    ui.profileGroup = profiles;
    ui.profiles = [0, 1, 2].map(index => {
      const node = button('vag-profile', profiles, undefined, () => { if (saving) return; viewed = index; feedback = null; partial = false; intervalInvalid = false; render(); });
      node.setAttribute('data-gallery-profile', String(index));
      const portrait = element('span', 'vag-profile-portrait', node); portrait.setAttribute('aria-hidden', 'true'); portrait.dataset.galleryTheme = PROFILE_VISUALS[index];
      const art = element('span', 'vag-profile-art', portrait);
      element('span', 'vag-profile-number', portrait, String(index + 1).padStart(2, '0'));
      const copy = element('span', 'vag-profile-copy', node), name = element('span', 'vag-profile-name', copy), kind = element('span', 'vag-profile-kind', copy), state = element('span', 'vag-profile-state', copy), dot = element('span', 'vag-profile-dirty', node);
      dot.setAttribute('aria-hidden', 'true'); return {node, name, kind, art, state, dot, markup: null};
    });
    const body = element('div', 'vag-body', shell), library = element('section', 'vag-library', body), libHead = element('div', 'vag-library-heading', library);
    ui.libraryTitle = element('h3', '', libHead); ui.jump = button('vag-jump', libHead, '', () => ui.side.scrollIntoView({block:'start', behavior:'instant'})); ui.jump.setAttribute('data-gallery-action','jump-settings'); ui.count = element('span', 'vag-count', libHead); ui.count.setAttribute('role', 'status'); ui.count.setAttribute('aria-live', 'polite');
    const targetLine = element('div', 'vag-target-line', library);
    ui.targetLabel = element('label', 'vag-search-label', targetLine); ui.targetLabel.htmlFor = 'vag-target';
    ui.targetSelect = element('select', 'vag-filter', targetLine); ui.targetSelect.id = 'vag-target';
    for (const role of [...ROLES, 'idle']) { const option = element('option', '', ui.targetSelect); option.value = role; }
    ui.targetSelect.addEventListener('change', () => setTarget(ui.targetSelect.value));
    ui.targetGainWrap = element('label', 'vag-role-volume vag-target-gain', targetLine);
    ui.targetGain = element('input', '', ui.targetGainWrap); Object.assign(ui.targetGain, {type: 'range', min: '0', max: '100', step: '1'});
    ui.targetGain.setAttribute('data-gallery-target-volume', ''); ui.targetGainValue = element('output', '', ui.targetGainWrap);
    ui.targetGain.addEventListener('input', () => setGain(target, Number(ui.targetGain.value) / 100));
    ui.targetNote = element('p', 'vag-target-note', library);
    ui.searchLabel = element('label', 'vag-search-label', library); ui.searchLabel.htmlFor = 'vag-search';
    ui.search = element('input', 'vag-search', library); Object.assign(ui.search, {id: 'vag-search', type: 'search', maxLength: 120, autocomplete: 'off'});
    ui.search.addEventListener('input', () => { query = ui.search.value.slice(0, 120); limit = 40; renderList(); });
    const filters = element('div', 'vag-filters', library);
    ui.species = element('select', 'vag-filter', filters); ui.species.setAttribute('data-gallery-filter', 'species');
    ui.roleFilter = element('select', 'vag-filter', filters); ui.roleFilter.setAttribute('data-gallery-filter', 'role');
    ui.species.addEventListener('change', () => { speciesFilter = ui.species.value; limit = 40; renderList(); });
    ui.roleFilter.addEventListener('change', () => { roleFilter = ui.roleFilter.value; limit = 40; renderList(); });
    const quietLabel = element('label', 'vag-quiet', library);
    ui.quiet = element('input', '', quietLabel); ui.quiet.type = 'checkbox'; ui.quietText = element('span', '', quietLabel);
    ui.quiet.addEventListener('change', () => { quietOnly = ui.quiet.checked; limit = 40; renderList(); });
    const scroll = element('div', 'vag-results-scroll', library); ui.resultsScroll = scroll;
    ui.results = element('div', 'vag-results', scroll); ui.more = button('vag-btn vag-more', scroll, '', () => { limit += 40; renderList(); });
    ui.more.setAttribute('data-gallery-action', 'more');
    const side = element('aside', 'vag-side', body); ui.side = side;
    ui.sideTitle = element('h3', '', side); ui.sideNote = element('p', 'vag-side-note', side);
    const roles = element('div', 'vag-roles', side); ui.roles = new Map();
    for (const role of ROLES) {
      const row = element('div', 'vag-role', roles), choose = button('vag-role-button', row, undefined, () => setTarget(role));
      choose.setAttribute('data-gallery-role', role);
      const name = element('strong', '', choose), selected = element('span', '', choose), rangeLabel = element('label', 'vag-role-volume', row), range = element('input', '', rangeLabel), output = element('output', '', rangeLabel);
      Object.assign(range, {type: 'range', min: '0', max: '100', step: '1'}); range.setAttribute('data-gallery-role-volume', role);
      range.addEventListener('input', () => setGain(role, Number(range.value) / 100));
      ui.roles.set(role, {row, choose, name, selected, range, output});
    }
    ui.reset = button('vag-reset', side, '', () => {
      if (saving) return;
      if (target === 'idle') { drafts[viewed].idleSound = makeProfile(viewed).idleSound; }
      else { drafts[viewed].soundAssignments[target] = saved[viewed].soundAssignments[target]; drafts[viewed].roleVolumes[target] = saved[viewed].roleVolumes[target]; }
      feedback = null; render();
    });
    ui.reset.setAttribute('data-gallery-action', 'reset-target');
    const idle = element('section', 'vag-idle', side), idleHead = element('div', 'vag-idle-head', idle);
    ui.idle = idle; ui.idleTitle = element('h3', '', idleHead); ui.idleEnabled = element('input', '', idleHead); ui.idleEnabled.type = 'checkbox'; ui.idleEnabled.setAttribute('data-gallery-idle-enabled', '');
    ui.idleEnabled.addEventListener('change', () => {
      if (ui.idleEnabled.checked && !drafts[viewed].idleSound.clipId) { target = 'idle'; feedback = {key: 'choose-idle', level: 'error'}; ui.idleEnabled.checked = false; }
      else { drafts[viewed].idleSound.enabled = ui.idleEnabled.checked; feedback = null; }
      render();
    });
    ui.idleNote = element('p', 'vag-side-note', idle);
    ui.idleChoose = button('vag-btn vag-idle-choose', idle, '', () => setTarget('idle')); ui.idleChoose.setAttribute('data-gallery-action', 'choose-idle');
    const idleVolumeLabel = element('label', 'vag-idle-label', idle); ui.idleVolumeCaption = element('span', '', idleVolumeLabel); ui.idleVolumeOutput = element('output', '', idleVolumeLabel); idleVolumeLabel.htmlFor = 'vag-idle-volume';
    ui.idleVolume = element('input', 'vag-idle-range', idle); Object.assign(ui.idleVolume, {id: 'vag-idle-volume', type: 'range', min: '0', max: '25', step: '1'});
    ui.idleVolume.addEventListener('input', () => setGain('idle', Number(ui.idleVolume.value) / 100));
    const intervalLabel = element('label', 'vag-idle-label', idle); ui.intervalCaption = element('span', '', intervalLabel);
    ui.interval = element('input', 'vag-idle-interval', intervalLabel); Object.assign(ui.interval, {type: 'number', min: '60', max: '900', step: '1'}); ui.interval.setAttribute('data-gallery-idle-interval', '');
    ui.interval.addEventListener('change', () => {
      const value = Number(ui.interval.value);
      if (!Number.isInteger(value) || value < 60 || value > 900) { intervalInvalid = true; feedback = {key: 'invalid-interval', level: 'error'}; }
      else { drafts[viewed].idleSound.intervalSeconds = value; intervalInvalid = false; feedback = null; }
      renderSidebar(); renderFooter();
    });
    const foot = element('footer', 'vag-foot', shell); ui.feedback = element('div', 'vag-feedback', foot); ui.feedback.setAttribute('role', 'status'); ui.feedback.setAttribute('aria-live', 'polite');
    const footActions = element('div', 'vag-foot-actions', foot);
    ui.discard = button('vag-btn vag-discard', footActions, '', () => { if (saving) return; drafts[viewed] = clone(saved[viewed]); feedback = null; partial = false; intervalInvalid = false; render(); });
    ui.discard.setAttribute('data-gallery-action', 'discard');
    ui.apply = button('vag-btn vag-btn--apply', footActions, '', () => { void apply(); }); ui.apply.setAttribute('data-gallery-action', 'apply');
    dialog.addEventListener('cancel', event => { if (saving) { event.preventDefault(); return; } event.preventDefault(); close(); });
    dialog.addEventListener('click', event => { if (event.target !== dialog) return; const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close(); });
    dialog.addEventListener('close', () => { opened = false; clearTimeout(previewTimer); previewId = null; previewPending = false; opener?.focus?.({preventScroll: true}); });
    doc.body.appendChild(dialog);
  }
  function setTarget(role) {
    if (saving || ![...ROLES, 'idle'].includes(role)) return;
    target = role; feedback = null; renderSidebar(); renderList(); renderFooter();
    if (role === 'idle' && !drafts[viewed].idleSound.clipId) { ui.search.focus({preventScroll: true}); }
  }
  function setGain(role, value) {
    if (saving || !bounded(value, role === 'idle' ? .25 : 1)) return;
    if (role === 'idle') drafts[viewed].idleSound.volume = value;
    else drafts[viewed].roleVolumes[role] = value;
    feedback = null; renderSidebar(); renderProfiles(); renderFooter();
  }
  function paintProfilePortrait(profile, index) {
    const theme = PROFILE_VISUALS[index], prefix = 'vag-profile-' + index;
    let markup = theme === 'natural' ? globalThis.VabesOwlArt : globalThis.VabesThemeArt?.svg?.(theme, prefix);
    if (typeof markup !== 'string' || !markup.includes('<svg')) markup = '';
    if (theme === 'natural' && markup) markup = markup.replace(/id="([^"]+)"/g, (_, id) => 'id="' + prefix + '-' + id + '"').replace(/url\(#([^)]+)\)/g, (_, id) => 'url(#' + prefix + '-' + id + ')');
    if (profile.markup !== markup) {
      profile.markup = markup;
      if (markup) profile.art.innerHTML = markup;
      else profile.art.textContent = ['◉', '▣', '◇'][index];
    }
    profile.kind.textContent = PROFILE_KINDS[index][language === 'en' ? 1 : 0];
  }
  function renderProfiles() {
    if (!ui) return;
    ui.profileGroup.setAttribute('aria-label', tr('Три звуковых профиля', 'Three audio profiles'));
    ui.profiles.forEach((profile, index) => {
      profile.node.setAttribute('aria-pressed', String(viewed === index)); profile.node.disabled = saving;
      profile.name.textContent = profileName(index);
      paintProfilePortrait(profile, index);
      profile.state.textContent = active === index ? tr('Сейчас используется', 'Currently active') : tr('Отдельный набор голосов', 'Independent voice set');
      profile.dot.hidden = !dirty(index);
      profile.node.setAttribute('aria-label', profileName(index) + ' · ' + PROFILE_KINDS[index][language === 'en' ? 1 : 0] + (active === index ? tr(' · активен', ' · active') : '') + (dirty(index) ? tr(' · есть изменения', ' · edited') : ''));
    });
  }
  function masterStatus() {
    const state = globalThis.VabesDashboard?.status;
    const audible = !!state?.enabled && Number(state.volume) > 0;
    ui.master.dataset.enabled = String(audible);
    ui.master.textContent = audible ? tr('Громкость оповещений · ', 'Notification volume · ') + Math.round(Number(state.volume) * 100) + '%' : tr('Оповещения без звука. Кнопка «Слушать» воспроизводит только выбранный образец.', 'Notifications are muted. Preview plays only the selected sample.');
  }
  function renderSidebar() {
    if (!ui) return;
    const draft = drafts[viewed];
    ui.targetLabel.textContent = tr('Куда назначить запись', 'Assign a clip to');
    for (const option of ui.targetSelect.options) option.textContent = option.value === 'idle' ? tr('Тихий звук в паузах', 'Quiet sound while idle') : roleName(option.value);
    ui.targetSelect.value = target; ui.targetSelect.disabled = saving;
    const targetGain = target === 'idle' ? draft.idleSound.volume : draft.roleVolumes[target];
    ui.targetGain.max = target === 'idle' ? '25' : '100'; ui.targetGain.value = String(Math.round(targetGain * 100)); ui.targetGain.disabled = saving;
    ui.targetGain.setAttribute('aria-label', tr('Громкость: ', 'Volume: ') + (target === 'idle' ? tr('тихие паузы', 'quiet idle') : roleName(target)));
    ui.targetGainValue.textContent = Math.round(targetGain * 100) + '%';
    ui.targetNote.textContent = tr('Кнопка «Выбрать» меняет только черновик. Применение — внизу.', '“Choose” edits your draft. Apply it when you are ready.');
    ui.sideTitle.textContent = tr('События и громкость', 'Events and volume');
    ui.sideNote.textContent = tr('Выбери событие, затем запись в библиотеке. Уровни учитывают общую громкость.', 'Choose an event, then a library clip. These levels use the master volume.');
    for (const role of ROLES) {
      const row = ui.roles.get(role); row.row.dataset.target = String(target === role); row.choose.setAttribute('aria-pressed', String(target === role)); row.choose.disabled = saving;
      row.name.textContent = roleName(role); row.selected.textContent = clipName(draft.soundAssignments[role]); row.selected.title = row.selected.textContent;
      row.range.value = String(Math.round(draft.roleVolumes[role] * 100)); row.range.disabled = saving;
      row.range.setAttribute('aria-label', tr('Громкость: ', 'Volume: ') + roleName(role)); row.output.textContent = Math.round(draft.roleVolumes[role] * 100) + '%';
    }
    ui.reset.textContent = tr('Вернуть сохранённый звук и уровень', 'Restore the saved clip and level'); ui.reset.disabled = saving;
    ui.idle.dataset.target = String(target === 'idle'); ui.idleTitle.textContent = tr('Тихие звуки в паузах', 'Quiet sounds while idle');
    ui.idleEnabled.checked = draft.idleSound.enabled; ui.idleEnabled.disabled = saving; ui.idleEnabled.setAttribute('aria-label', tr('Включить тихие звуки в паузах', 'Enable quiet idle sounds'));
    ui.idleNote.textContent = tr('Необязательные редкие звуки. Работают при включённом общем звуке.', 'Optional, occasional sounds. They use your master sound setting.');
    ui.idleChoose.textContent = draft.idleSound.clipId ? clipName(draft.idleSound.clipId) : tr('Выбрать тихую запись →', 'Choose a quiet clip →'); ui.idleChoose.title = ui.idleChoose.textContent; ui.idleChoose.disabled = saving;
    ui.idleVolumeCaption.textContent = tr('Уровень тихих звуков', 'Quiet-sound level'); ui.idleVolumeOutput.textContent = Math.round(draft.idleSound.volume * 100) + '%'; ui.idleVolume.value = String(Math.round(draft.idleSound.volume * 100)); ui.idleVolume.disabled = saving;
    ui.idleVolume.setAttribute('aria-label', ui.idleVolumeCaption.textContent);
    ui.intervalCaption.textContent = tr('Интервал, секунд', 'Interval, seconds'); if (doc.activeElement !== ui.interval && !intervalInvalid) ui.interval.value = String(draft.idleSound.intervalSeconds); ui.interval.disabled = saving;
  }
  function feedbackText() {
    const key = feedback?.key;
    const messages = {
      'choose-idle': ['Сначала выбери запись для тихих пауз.', 'Choose a quiet-idle clip first.'],
      'invalid-interval': ['Интервал — целое число от 60 до 900 секунд.', 'Use a whole number from 60 to 900 seconds.'],
      'preview-muted': ['Включи общий звук и подними общую громкость, затем нажми «Слушать».', 'Enable master sound and raise its volume, then choose Preview.'],
      'preview-zero': ['Уровень выбранного события равен нулю. Подними его для прослушивания.', 'The selected event level is zero. Raise it to preview this clip.'],
      'preview-unlock': ['Браузер не разрешил звук. Повтори нажатие Play или проверь разрешение звука для Vabes.', 'The browser blocked audio. Click Play again or check sound permissions for Vabes.'],
      'preview-asset': ['Не удалось загрузить или прочитать запись. Попробуй другой образец.', 'This clip could not be loaded or decoded. Try another sample.'],
      'preview-blocked': ['Звук сейчас недоступен: возможно, уже звучит важное оповещение. Попробуй ещё раз.', 'Sound is unavailable, or an important notification has priority. Try again.'],
      'preview-unavailable': ['Обновлённый модуль прослушивания ещё не подключён.', 'The updated preview module is not connected yet.'],
      'preview-playing': ['Прослушивание записи с выбранным уровнем.', 'Previewing the clip at your selected level.'],
      'invalid-profile': ['Проверь записи, уровни и интервал перед применением.', 'Check the clips, levels and interval before applying.'],
      'missing-clip': ['В профиле есть недоступная запись. Выбери замену перед применением.', 'A selected clip is unavailable. Choose a replacement before applying.'],
      'apply-unavailable': ['Звуковой модуль пока не готов к применению профиля.', 'The sound module is not ready to apply a profile.'],
      'widget-update': ['Для новых голосов и громкости событий обнови Windows-виджет. Черновик сохранён; звук не включался автоматически.', 'Update the Windows widget for the new voices and event levels. Your draft is preserved; sound was not enabled automatically.'],
      'apply-failed': ['Не удалось применить назначения. Изменения остались в черновике.', 'Could not apply the assignments. Your draft is preserved.'],
      'apply-partial': ['Записи назначены, но уровни и паузы не применились. Черновик сохранён в этом окне; повтори применение.', 'Clips were assigned, but the levels and idle options did not apply. Your draft is kept in this window; try Apply again.'],
      'applied': ['Профиль сохранён и применяется. Общий звук не менялся.', 'Profile saved and applied. Your master sound setting is preserved.'],
      'applied-session': ['Применено в этом окне. Браузер не разрешил сохранить профиль после закрытия.', 'Applied in this window. Browser storage did not allow saving it for later.'],
      'applied-legacy': ['Записи применены. Уровни и паузы сохранены в профиле; для них нужен обновлённый звуковой модуль.', 'Clips applied. Levels and idle options are saved in the profile and need the updated sound module.'],
      'restored-warning': ['Не удалось прочитать сохранённые профили. Текущие назначения оставлены как исходные.', 'Saved profiles could not be read. Your current assignments are used as the starting point.']
    };
    if (key && messages[key]) return messages[key][language === 'en' ? 1 : 0];
    if (saving) return tr('Применяем выбранный звуковой профиль…', 'Applying the selected audio profile…');
    if (dirty(viewed)) return tr('Есть изменения. Нажми «Сохранить и применить», когда набор готов.', 'You have draft changes. Save and apply when the set is ready.');
    if (active !== viewed) return tr('Этот набор можно применить независимо от двух других.', 'You can apply this voice set independently of the other two.');
    return tr('Выбор и смена профиля ничего не воспроизводят.', 'Selecting clips and switching profiles stays silent.');
  }
  function renderFooter() {
    if (!ui) return;
    ui.feedback.textContent = feedbackText(); ui.feedback.dataset.level = feedback?.level || '';
    ui.apply.textContent = saving ? tr('Применяем…', 'Applying…') : tr('Сохранить и применить', 'Save and apply');
    ui.apply.disabled = saving || loading; ui.apply.setAttribute('aria-busy', String(saving));
    ui.discard.textContent = tr('Отменить изменения', 'Discard changes'); ui.discard.disabled = saving || !dirty(viewed); ui.close.disabled = saving;
  }
  function renderList() {
    if (!ui) return;
    const focused = ui.results.contains(doc.activeElement) ? {id: doc.activeElement?.dataset?.galleryClip, action: doc.activeElement?.dataset?.galleryAction} : null;
    ui.results.replaceChildren();
    const needle = query.trim().toLocaleLowerCase(language === 'en' ? 'en-US' : 'ru-RU');
    const filtered = entries.filter(entry => (!speciesFilter || entry.speciesKey === speciesFilter) && (!roleFilter || entry.roles.includes(roleFilter)) && (!quietOnly || entry.tags.some(tag => tag === 'quiet' || tag === 'idle')) && (!needle || [entry.id, entry.name.ru, entry.name.en, entry.species.ru, entry.species.en, entry.species.latin, ...entry.roles.flatMap(role => ROLE_TEXT[role])].join(' ').toLocaleLowerCase(language === 'en' ? 'en-US' : 'ru-RU').includes(needle)));
    ui.count.textContent = loading ? tr('Загружаем…', 'Loading…') : loaded ? filtered.length + ' / ' + entries.length : '—';
    ui.count.setAttribute('aria-label', loading ? tr('Загрузка записей', 'Loading clips') : tr('Найдено записей: ', 'Matching clips: ') + filtered.length + tr(' из ', ' of ') + entries.length);
    ui.more.hidden = loading || !!error || filtered.length <= limit;
    ui.more.textContent = tr('Показать ещё · ', 'Show more · ') + Math.max(0, filtered.length - limit);
    if (loading || error || !filtered.length) {
      const empty = element('div', 'vag-empty' + (loading ? ' vag-loading' : ''), ui.results);
      element('strong', '', empty, loading ? tr('Собираем голоса…', 'Gathering the voices…') : error ? tr('Библиотека пока недоступна', 'The library is unavailable') : entries.length ? tr('Ничего не нашлось', 'No matching clips') : tr('Библиотека ещё пуста', 'The library is empty'));
      element('span', '', empty, loading ? tr('Ни одна запись не включается автоматически.', 'No clip plays automatically.') : error ? tr('Проверь соединение с локальным пультом и повтори загрузку.', 'Check the local dashboard connection, then retry.') : entries.length ? tr('Попробуй другое название, вид совы или фильтр.', 'Try another name, owl species or filter.') : tr('Записи появятся после подготовки звукового набора.', 'Clips will appear when the sound library is ready.'));
      if (error) { const retry = button('vag-btn vag-retry', empty, tr('Повторить загрузку', 'Retry loading'), () => { void loadCatalog(true); }); retry.setAttribute('data-gallery-action', 'retry'); }
      return;
    }
    const selected = target === 'idle' ? drafts[viewed].idleSound.clipId : drafts[viewed].soundAssignments[target];
    const format = new Intl.NumberFormat(language === 'en' ? 'en-US' : 'ru-RU', {maximumFractionDigits: 2});
    for (const entry of filtered.slice(0, limit)) {
      const card = element('article', 'vag-clip', ui.results); card.dataset.selected = String(selected === entry.id); card.setAttribute('data-gallery-entry', entry.id);
      element('span', 'vag-clip-species', card, localized(entry.species));
      const title = element('h4', '', card, localized(entry.name)); title.title = title.textContent;
      element('span', 'vag-clip-latin', card, entry.species.latin);
      const meta = element('div', 'vag-clip-meta', card); element('span', '', meta, format.format(entry.durationSeconds) + tr(' с', ' s'));
      for (const tag of entry.tags) element('span', 'vag-tag', meta, tag === 'quiet' ? tr('тихий', 'quiet') : tr('для пауз', 'idle'));
      const actions = element('div', 'vag-clip-actions', card);
      const play = button('vag-btn vag-btn--preview', actions, undefined, () => { void preview(entry.id); });
      play.setAttribute('data-gallery-action', 'preview'); play.setAttribute('data-gallery-clip', entry.id); play.disabled = previewPending || saving;
      element('span', 'vag-play-symbol', play, previewId === entry.id ? '◌' : '▷');
      element('span', '', play, previewPending && previewId === entry.id ? tr('Готовим…', 'Loading…') : previewId === entry.id ? tr('Повторить', 'Replay') : tr('Слушать', 'Preview'));
      play.setAttribute('aria-label', tr('Слушать: ', 'Preview: ') + localized(entry.name));
      const choose = button('vag-btn vag-btn--select', actions, selected === entry.id ? tr('Выбрано', 'Selected') : tr('Выбрать', 'Choose'), () => selectClip(entry.id));
      choose.setAttribute('data-gallery-action', 'select'); choose.setAttribute('data-gallery-clip', entry.id); choose.disabled = saving; choose.setAttribute('aria-pressed', String(selected === entry.id));
      choose.setAttribute('aria-label', tr('Назначить ', 'Assign ') + localized(entry.name) + tr(' · ', ' · ') + (target === 'idle' ? tr('тихие паузы', 'quiet idle') : roleName(target)));
    }
    if (focused?.id && validId(focused.id) && ['select', 'preview'].includes(focused.action)) ui.results.querySelector('[data-gallery-clip="' + focused.id + '"][data-gallery-action="' + focused.action + '"]')?.focus({preventScroll: true});
  }
  function render() {
    if (!ui) return;
    ui.kicker.textContent = tr('VABES / БИБЛИОТЕКА ГОЛОСОВ', 'VABES / VOICE LIBRARY'); ui.title.textContent = tr('Голоса сов', 'Owl voices');
    ui.description.textContent = tr('Сова 1, 2 и 3 — три независимых звуковых профиля. У каждого свои записи событий, уровни и необязательные тихие звуки.', 'Owl 1, 2 and 3 are independent audio profiles. Each has its own event clips, levels and optional quiet-idle sounds.');
    ui.close.setAttribute('aria-label', tr('Закрыть библиотеку голосов', 'Close voice library'));
    ui.libraryTitle.textContent = tr('Найди свой голос', 'Find your voice'); ui.jump.textContent = tr('События и паузы ↓', 'Events and idle ↓'); ui.searchLabel.textContent = tr('Поиск по записи или виду совы', 'Search clips or owl species');
    ui.search.placeholder = tr('Неясыть, филин, короткий зов…', 'Tawny owl, eagle owl, short call…');
    if (doc.activeElement !== ui.search) ui.search.value = query;
    ui.search.disabled = loading; ui.quietText.textContent = tr('Только тихие и подходящие для пауз', 'Quiet and idle-friendly clips only'); ui.quiet.checked = quietOnly;
    ui.species.setAttribute('aria-label', tr('Вид совы', 'Owl species')); ui.roleFilter.setAttribute('aria-label', tr('Рекомендованное событие', 'Recommended event'));
    const species = [...new Map(entries.map(entry => [entry.speciesKey, localized(entry.species)])).entries()].sort((a, b) => a[1].localeCompare(b[1], language));
    const speciesSignature = JSON.stringify([language, species]);
    if (ui.species.dataset.signature !== speciesSignature) {
      ui.species.replaceChildren(); const all = element('option', '', ui.species, tr('Все виды сов', 'All owl species')); all.value = '';
      for (const [key, name] of species) { const option = element('option', '', ui.species, name); option.value = key; }
      ui.species.dataset.signature = speciesSignature;
    }
    ui.species.value = speciesFilter; ui.species.disabled = loading;
    const roleSignature = language;
    if (ui.roleFilter.dataset.signature !== roleSignature) {
      ui.roleFilter.replaceChildren(); const all = element('option', '', ui.roleFilter, tr('Любое событие', 'Any event')); all.value = '';
      for (const role of ROLES) { const option = element('option', '', ui.roleFilter, roleName(role)); option.value = role; }
      ui.roleFilter.dataset.signature = roleSignature;
    }
    ui.roleFilter.value = roleFilter; ui.roleFilter.disabled = loading;
    masterStatus(); renderProfiles(); renderSidebar(); renderList(); renderFooter();
  }
  function selectClip(id) {
    if (saving || !entryMap.has(id)) return;
    if (target === 'idle') drafts[viewed].idleSound.clipId = id;
    else drafts[viewed].soundAssignments[target] = id;
    feedback = null; partial = false; render();
  }
  let previewGeneration = 0;
  async function preview(id) {
    if (saving || previewPending || !entryMap.has(id)) return false;
    const sounds = globalThis.VabesSounds;
    if (typeof sounds?.previewClip !== 'function' || typeof sounds?.unlock !== 'function') { feedback = {key: 'preview-unavailable', level: 'error'}; renderFooter(); return false; }
    const generation = ++previewGeneration, clip = entryMap.get(id);
    const requestedVolume = target === 'idle' ? drafts[viewed].idleSound.volume : drafts[viewed].roleVolumes[target];
    previewPending = true; previewId = id; feedback = null; clearTimeout(previewTimer); renderList(); renderFooter();
    try {
      const unlocked = await sounds.unlock();
      if (generation !== previewGeneration || !opened) return false;
      const volume = requestedVolume;
      const played = unlocked !== false && await sounds.previewClip(id, {volume});
      if (generation !== previewGeneration) return false;
      if (played !== true) {
        const state = globalThis.VabesDashboard?.status;
        feedback = {key: unlocked === false ? 'preview-unlock' : volume === 0 ? 'preview-zero' : globalThis.VabesAudioEngine?.status.lastError === 'clip-unavailable' ? 'preview-asset' : 'preview-blocked', level: 'error'}; previewId = null;
      } else {
        feedback = {key: 'preview-playing', level: ''};
        previewTimer = setTimeout(() => { if (generation !== previewGeneration) return; previewId = null; if (feedback?.key === 'preview-playing') feedback = null; if (opened) { renderList(); renderFooter(); } }, Math.min(12000, clip.durationSeconds * 1000 + 300));
      }
      return played === true;
    } catch {
      if (generation === previewGeneration) { previewId = null; feedback = {key: 'preview-blocked', level: 'error'}; }
      return false;
    } finally { if (generation === previewGeneration) { previewPending = false; if (opened) { renderList(); renderFooter(); } } }
  }
  async function loadCatalog(force = false) {
    if (loading) return loadTask;
    if (loaded && !force) return true;
    loading = true; error = null; if (ui) render();
    const controller = new AbortController(); request = controller;
    const deadline = setTimeout(() => controller.abort(), 10000);
    loadTask = (async () => {
      try {
        const response = await globalThis.fetch('/api/audio-gallery', {method: 'GET', cache: 'no-store', credentials: 'same-origin', signal: controller.signal});
        if (!response.ok) throw new Error('Catalog unavailable');
        const body = await response.json();
        if (!plain(body) || !Array.isArray(body.entries)) throw new Error('Invalid catalog');
        const next = [], seen = new Set();
        for (const raw of body.entries.slice(0, 2000)) { const entry = normalizeEntry(raw); if (entry && !seen.has(entry.id)) { next.push(entry); seen.add(entry.id); } }
        entries = next; entryMap = new Map(next.map(entry => [entry.id, entry])); loaded = true;
        return true;
      } catch { error = 'catalog-unavailable'; return false; }
      finally { clearTimeout(deadline); loading = false; request = null; loadTask = null; if (ui) render(); updateMount(); }
    })();
    return loadTask;
  }
  async function apply() {
    if (saving || loading) return false;
    const intervalValue = Number(ui?.interval.value);
    if (intervalInvalid || !Number.isInteger(intervalValue) || intervalValue < 60 || intervalValue > 900) { feedback = {key: 'invalid-interval', level: 'error'}; renderFooter(); return false; }
    let profile;
    try { profile = validateProfile(drafts[viewed]); }
    catch { feedback = {key: 'invalid-profile', level: 'error'}; renderFooter(); return false; }
    const selected = Object.values(profile.soundAssignments).concat(profile.idleSound.clipId ? [profile.idleSound.clipId] : []);
    if (selected.some(id => !builtin(id) && !entryMap.has(id))) { feedback = {key: 'missing-clip', level: 'error'}; renderFooter(); return false; }
    const dashboard = globalThis.VabesDashboard;
    if (typeof dashboard?.setSoundOptions !== 'function') { feedback = {key: 'apply-unavailable', level: 'error'}; renderFooter(); return false; }
    const index = viewed;
    saving = true; feedback = null; partial = false; render();
    try {
      const assigned = await dashboard.setSoundOptions({soundAssignments: clone(profile.soundAssignments)});
      if (assigned !== true) { feedback = {key: dashboard.status?.audioGalleryError ? 'widget-update' : 'apply-failed', level: 'error'}; return false; }
      if (typeof dashboard.setAudioProfile === 'function') {
        partial = true;
        const applied = await dashboard.setAudioProfile(clone(profile));
        if (applied !== true) { partial = true; feedback = {key: 'apply-partial', level: 'error'}; return false; }
      }
      saved[index] = profile; drafts[index] = clone(profile); active = index; partial = false;
      let persisted = true;
      try { globalThis.localStorage.setItem(STORE, JSON.stringify({version: 1, active, profiles: saved})); }
      catch { persisted = false; }
      feedback = {key: !persisted ? 'applied-session' : typeof dashboard.setAudioProfile !== 'function' ? 'applied-legacy' : 'applied', level: 'success'};
      restored = true;
      doc.dispatchEvent(new CustomEvent('vabes-audio-profile', {detail: clone(profile)}));
      return true;
    } catch { feedback = {key: dashboard.status?.audioGalleryError ? 'widget-update' : partial ? 'apply-partial' : 'apply-failed', level: 'error'}; return false; }
    finally { saving = false; render(); updateMount(); }
  }
  function updateMount() {
    if (!mountCard) return;
    mountCard.querySelector('h3').textContent = tr('Голоса сов', 'Owl voices');
    mountCard.querySelector('p').textContent = tr('Три звуковых профиля, библиотека записей и уровни для каждого события.', 'Three audio profiles, a clip library and a level for every event.');
    const openButton = mountCard.querySelector('button');
    openButton.textContent = loaded ? tr('Открыть библиотеку · ', 'Open library · ') + entries.length : tr('Открыть библиотеку', 'Open voice library');
    openButton.setAttribute('aria-haspopup', 'dialog'); openButton.setAttribute('aria-controls', 'vabesAudioGallery');
  }
  function mount() {
    if (!doc?.body) return false;
    const panel = doc.getElementById('settings-panel-sounds');
    if (!panel) return false;
    if (mountCard?.isConnected) return true;
    const existing = doc.getElementById('vabesAudioGalleryEntry');
    if (existing) { mountCard = existing; updateMount(); return true; }
    installStyle(); mountCard = element('section', 'vag-entry'); mountCard.id = 'vabesAudioGalleryEntry'; mountCard.setAttribute('data-user-content', '');
    const icon = element('span', 'vag-entry-icon', mountCard, '♫'); icon.setAttribute('aria-hidden', 'true');
    const copy = element('div', 'vag-entry-copy', mountCard); element('h3', '', copy); element('p', '', copy);
    const openButton = button('vag-btn vag-open', mountCard, '', () => { void open(); }); openButton.setAttribute('data-gallery-action', 'open');
    const anchor = panel.querySelector('.sound-theme');
    if (anchor) anchor.before(mountCard); else (panel.querySelector('.settings-card') || panel).appendChild(mountCard);
    updateMount(); return true;
  }
  async function open(options = {}) {
    if (!doc?.body || saving) return false;
    if (typeof options === 'string') options = {role: options};
    if (!plain(options)) options = {};
    language = doc.documentElement.lang === 'en' ? 'en' : 'ru';
    if (firstOpen && !restored && !anyDirty()) { saved = [0, 1, 2].map(index => makeProfile(index)); drafts = saved.map(clone); }
    firstOpen = false;
    if (Number.isInteger(options.profile) && options.profile >= 0 && options.profile < 3) viewed = options.profile;
    if ([...ROLES, 'idle'].includes(options.role)) target = options.role;
    createDialog(); opener = doc.activeElement;
    if (!opened) { opened = true; dialog.showModal(); }
    feedback = restoreWarning ? {key: 'restored-warning', level: 'error'} : null; restoreWarning = false;
    render(); ui.search.focus({preventScroll: true});
    return loadCatalog();
  }
  function close() {
    if (!dialog || saving) return false;
    opened = false; previewGeneration++; clearTimeout(previewTimer); previewId = null; previewPending = false;
    try { globalThis.VabesSounds?.stopPreview?.()?.catch?.(() => {}); } catch {}
    if (dialog.open) dialog.close();
    return true;
  }
  function boot() {
    mount();
    observer = new MutationObserver(() => { if (!mountCard?.isConnected) mount(); });
    observer.observe(doc.body, {childList: true, subtree: true});
    languageObserver = new MutationObserver(() => { const next = doc.documentElement.lang === 'en' ? 'en' : 'ru'; if (next === language) return; language = next; updateMount(); if (opened) render(); });
    languageObserver.observe(doc.documentElement, {attributes: true, attributeFilter: ['lang']});
    doc.addEventListener('vabes-audio-setting', () => { if (opened) masterStatus(); });
    globalThis.addEventListener?.('pagehide', () => { observer.disconnect(); languageObserver.disconnect(); request?.abort(); clearTimeout(previewTimer); }, {once: true});
    doc.dispatchEvent(new CustomEvent('vabes-audio-profile-ready', {detail: clone(saved[active])}));
  }
  globalThis.VabesAudioGallery = Object.freeze({
    open, close, refresh: () => loadCatalog(true), validateProfile,
    syncAssignments(values) {const next=clone(saved[active]);for(const [role,id] of Object.entries(values||{})){if(!ROLES.includes(role)||!(builtin(id)||validId(id)))return false;next.soundAssignments[role]=id;}try{validateProfile(next);}catch{return false;}saved[active]=next;drafts[active]=clone(next);try{globalThis.localStorage.setItem(STORE,JSON.stringify({version:1,active,profiles:saved}));}catch{}if(opened)render();updateMount();return true;},
    get profile() { return clone(saved[active]); },
    get status() { return {open: opened, loading, loaded, saving, activeProfile: active, viewProfile: viewed, entryCount: entries.length, dirty: anyDirty(), currentDirty: dirty(viewed), invalidInterval: intervalInvalid, partial, error, profiles: saved.map(clone), language}; }
  });
  if (doc) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, {once: true}); else boot(); }
})();
