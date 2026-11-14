/* Settings and state icons; no sound, process control or network polling. */
(() => {
  'use strict';
  const validScalar = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value) : '');
  function identity(state, snapshot) {
    if (!state?.id || !snapshot || typeof snapshot !== 'object') return null;
    const lanes = Array.isArray(snapshot.lanes) ? snapshot.lanes.filter((lane) => lane && typeof lane === 'object' && !Array.isArray(lane)) : [];
    const laneKey = (lane) => [
      validScalar(lane.key),
      validScalar(lane.n ?? lane.id),
      validScalar(lane.state),
      validScalar(lane.activity),
      validScalar(lane.phase),
      validScalar(lane.role),
      ...['proj', 'unit', 'item', 'id', 't', 'eventId', 'startedAt', 'claimAt'].map((key) => validScalar(lane.task?.[key])),
      validScalar(lane.eventId),
      validScalar(lane.errorId),
      validScalar(lane.providerLimit?.observedAt),
    ];
    let observed;
    if (state.id === 'owner-decision') {
      const decisions = (Array.isArray(snapshot.decisions) ? snapshot.decisions : [])
        .filter((decision) => decision && typeof decision === 'object' && !Array.isArray(decision))
        .filter((decision) => {
          if (globalThis.VabesActivity?.derive) return globalThis.VabesActivity.derive({ decisions: [decision], attentionPolicy: snapshot.attentionPolicy }).id === 'owner-decision';
          return !decision.answered && 'decision:' + String(decision.key || decision.project || '') + '/' + decision.id === state.source;
        });
      observed = decisions.map((decision) => [validScalar(decision.key || decision.project), validScalar(decision.id), validScalar(decision.since), validScalar(decision.eventId)]);
    } else {
      const selected = lanes.filter((lane) =>
        state.reason === 'current-work'
          ? lane.state === 'working'
          : state.reason === 'current-error'
            ? ['error', 'failed', 'stuck'].includes(lane.state) || lane.power === 'down' || !!lane.guard
            : state.reason === 'current-provider-limit' || state.reason === 'current-iteration-cap'
              ? ['provider-limit', 'cap'].includes(lane.state)
              : state.reason === 'current-wait'
                ? ['idle', 'pause', 'waiting', 'hold'].includes(lane.state)
                : false
      );
      observed = selected.map(laneKey);
    }
    observed.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    return JSON.stringify([state.id, state.reason || '', observed.length ? observed : state.source || null]);
  }
  class ThoughtWindow {
    constructor({ durationMs = 4000, now = () => globalThis.performance?.now?.() ?? Date.now() } = {}) {
      this.durationMs = Number.isFinite(durationMs) ? Math.max(3000, Math.min(5000, durationMs)) : 4000;
      this.now = now;
      this.home = false;
      this.visible = false;
      this.reset();
    }
    reset() {
      this.baseline = false;
      this.pendingBaseline = true;
      this.key = null;
      this.state = { id: null };
      this.expiresAt = 0;
      return this.read();
    }
    presentation({ home = this.home, visible = this.visible } = {}) {
      const wasEligible = this.home && this.visible;
      this.home = home === true;
      this.visible = visible === true;
      const eligible = this.home && this.visible;
      if (!eligible) this.expiresAt = 0;
      if (eligible !== wasEligible) this.pendingBaseline = true;
      return this.read();
    }
    observe(state, snapshot, presentation = {}) {
      this.presentation(presentation);
      if (presentation.connected === false || !snapshot || snapshot.connected === false || snapshot.offline === true || snapshot.stale === true) return this.reset();
      const key = identity(state, snapshot);
      this.state = state || { id: null };
      if (!this.baseline || this.pendingBaseline) {
        this.baseline = true;
        this.pendingBaseline = false;
        this.key = key;
        this.expiresAt = 0;
      } else if (key !== this.key) {
        this.key = key;
        this.expiresAt = key && this.home && this.visible ? this.now() + this.durationMs : 0;
      }
      return this.read();
    }
    read() {
      if (this.expiresAt && this.now() >= this.expiresAt) this.expiresAt = 0;
      return { visible: !!(this.home && this.visible && this.expiresAt), expiresAt: this.expiresAt, state: this.state };
    }
  }
  globalThis.VabesThoughtPolicy = Object.freeze({ ThoughtWindow, identity });
  const doc = globalThis.document;
  if (!doc || globalThis.VabesMascotThemes) return;
  const STORAGE = 'vabes.owl.visualTheme';
  const known = ['natural', 'robot', 'hologram', 'hologram-classic'];
  let selected = 'natural';
  let card = null;
  let timer = 0;
  let scheduled = false;
  let disposed = false;
  let lastData = null;
  let freshAt = 0;
  let offline = false;
  let current = { id: null };
  let lastActivityKey = '';
  let persisted = true;
  const hosts = new Map();
  const thoughtWindow = new ThoughtWindow({ durationMs: 4000 });
  let expiryTimer = 0;
  let armedExpiryAt = 0;
  const liveMotion = globalThis.VabesLiveMotion?.create();
  const language = () => (doc.getElementById('brandOwl')?.getAttribute('lang') === 'en' || doc.documentElement.lang === 'en' ? 'en' : 'ru');
  const tr = (ru, en) => (language() === 'en' ? en : ru);
  try {
    const saved = localStorage.getItem(STORAGE);
    if (known.includes(saved)) selected = saved;
  } catch {
    persisted = false;
  }
  const style = doc.createElement('style');
  style.id = 'vabesMascotSettingsStyle';
  style.textContent = `
  .vmt-live-controls{display:grid;gap:7px;margin:10px 0;font-size:12px}.vmt-live-controls select{max-width:100%;padding:6px}.vmt-live-controls input{margin-right:6px}
  .vmt-main-picker-link{display:block;margin:7px 0;font-size:11px;color:inherit;text-underline-offset:3px}
  .vmt-settings{border:0;margin:22px 0 0;padding:18px 0 0;border-top:1px solid var(--line,#ffffff1c);min-width:0}.vmt-settings legend{float:left;width:100%;padding:0;margin:0 0 7px;font-size:14px;font-weight:500}
  .vmt-hero-roster{clear:both;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:14px 0}
  .vmt-hero-card{position:relative;display:flex;min-width:0;flex-direction:column;align-items:center;gap:5px;padding:10px 6px;border:1px solid var(--line,#ffffff20);border-radius:12px;cursor:pointer;text-align:center;background:var(--vmt-choice-bg,#ffffff03);font:inherit;color:inherit}
  .vmt-hero-card[aria-pressed="true"]{border-color:var(--gold,#c4b394);background:#b3aa8d0b;box-shadow:0 0 0 1px inset #c8b69312}
  .vmt-hero-card:focus-visible{outline:2px solid var(--gold,#c4b394);outline-offset:3px}
  .vmt-hero-thumb{pointer-events:none;width:64px;height:64px;display:grid;place-items:end center}
  .vmt-hero-thumb>svg{display:block;width:calc(68px * var(--family-scale,1));height:calc(68px * var(--family-scale,1));overflow:visible}
  .vmt-hero-name{font:500 11px/1.4 Inter,'Segoe UI',sans-serif}
  .vmt-hero-role{font:10px/1.45 Inter,'Segoe UI',sans-serif;opacity:.65;max-width:100%;overflow-wrap:anywhere}
  .vmt-hero-selected{font:10px/1.3 Inter,'Segoe UI',sans-serif;color:var(--gold,#c4b394)}
  .vmt-hero-selected::before{content:"✓ ";color:inherit}
  .vmt-scope,.vmt-feedback{font:11px/1.65 Inter,'Segoe UI',sans-serif;margin:7px 0;opacity:.75}.vmt-feedback{min-height:18px}
  .vmt-comic-activity{display:flex;gap:7px;align-items:center;font-size:10px;line-height:1.4;margin:0 0 5px;color:inherit}.vmt-comic-activity img{width:28px;height:28px;object-fit:contain;flex:none}.vmt-comic-activity[hidden]{display:none}.vmt-comic-activity .vmt-thought-glyph{display:none}.vmt-comic-activity[data-fallback=true] .vmt-thought-glyph{display:inline}.vmt-guide-link{font-size:11px;color:inherit;text-underline-offset:3px}@media(max-width:520px){.vmt-hero-roster{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.vmt-hero-card{padding:9px 4px}.vmt-hero-thumb{width:56px;height:56px}}`;
  doc.head.append(style);
  const shadowCSS = `.vmt-thought{position:absolute;z-index:3;top:-3%;right:-5%;width:46px;height:44px;padding:4px;background:#f5f1e7;border:1px solid #c7baa1;border-radius:18px;box-shadow:0 2px 8px #0002;pointer-events:none;color:#39362e}.vmt-thought:after{content:'';position:absolute;width:6px;height:6px;bottom:-6px;left:7px;border:1px solid #c7baa1;background:#f5f1e7;border-radius:50%}.vmt-thought img{width:100%;height:100%;object-fit:contain}.vmt-thought[hidden]{display:none!important}.vmt-thought-label{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.vmt-thought[data-fallback=true]{width:130px;height:auto;min-height:36px;display:flex;align-items:center;gap:5px;font:10px/1.4 Inter,'Segoe UI',sans-serif}.vmt-thought[data-fallback=true] .vmt-thought-label{position:static;clip-path:none;width:auto;height:auto;overflow:visible}.vmt-thought-glyph{display:none}.vmt-thought[data-fallback=true] .vmt-thought-glyph{display:inline;font-size:18px}.vmt-thought[data-fallback=true] img{display:none}`;
  const put = (element, text) => {
    if (element && element.textContent !== text) element.textContent = text;
  };
  function heroText(hero, field) {
    if (!hero) return '';
    const en = language() === 'en';
    if (field === 'name') return en ? hero.nameEn : hero.nameRu;
    if (field === 'role') return en ? hero.roleEn : hero.roleRu;
    if (field === 'rankLabel') return en ? hero.rankLabelEn : hero.rankLabelRu;
    return '';
  }
  function sortedHeroes() {
    return [...(globalThis.VabesTeamArt?.characters || [])].sort((a, b) => (a.logoOrder || a.rank || 99) - (b.logoOrder || b.rank || 99));
  }
  function paintHeroThumb(container, hero) {
    const markup = globalThis.VabesTeamArt?.svg?.(hero.id, 'settings-thumb-' + hero.id);
    if (markup) container.innerHTML = markup;
    else container.textContent = hero.initial || '◉';
  }
  function imageFor(id, size = 96) {
    return '/mascot/icons/' + id + '-' + size + '.webp';
  }
  function makeBadge(root, shadow = false) {
    const box = doc.createElement('span');
    box.className = shadow ? 'vmt-thought' : 'vmt-comic-activity';
    box.hidden = true;
    box.setAttribute('role', 'img');
    const img = doc.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    img.width = shadow ? 36 : 28;
    img.height = shadow ? 36 : 28;
    const glyph = doc.createElement('span');
    glyph.className = 'vmt-thought-glyph';
    glyph.setAttribute('aria-hidden', 'true');
    const text = doc.createElement('span');
    if (shadow) text.className = 'vmt-thought-label';
    img.addEventListener('error', () => {
      box.dataset.fallback = 'true';
      img.hidden = true;
    });
    img.addEventListener('load', () => {
      delete box.dataset.fallback;
      img.hidden = false;
    });
    box.append(img, glyph, text);
    root.append(box);
    return { box, img, text, glyph, id: null };
  }
  function paintBadge(badge, state, hidden = false) {
    const entry = globalThis.VabesActivity?.entries.find((item) => item.id === state.id);
    const id = entry?.id;
    badge.box.hidden = !id || hidden;
    if (!id) return;
    const label = entry[language()];
    const text = state.text ? label + ': ' + state.text : label;
    if (badge.text.textContent !== label) badge.text.textContent = label;
    badge.box.setAttribute('aria-label', text);
    badge.box.title = text;
    put(badge.glyph, entry.glyph);
    if (badge.id !== id) {
      badge.id = id;
      badge.img.hidden = false;
      delete badge.box.dataset.fallback;
      badge.img.src = imageFor(id);
      badge.img.srcset = imageFor(id) + ' 1x, ' + imageFor(id, 192) + ' 2x';
    }
  }
  function attach(owl) {
    if (hosts.has(owl) || owl.hasAttribute('data-mascot-demo')) return hosts.get(owl)?.adapter || null;
    const adapter = globalThis.VabesMascotMotion?.attach(owl);
    if (!adapter) return null;
    const css = doc.createElement('style');
    css.textContent = shadowCSS;
    owl.shadowRoot.append(css);
    const badge = owl.id === 'brandOwl' ? makeBadge(owl.shadowRoot, true) : null;
    const observer = new MutationObserver(() => {
      updateLabels();
      renderActivity();
    });
    observer.observe(owl, { attributes: true, attributeFilter: ['lang', 'hidden'] });
    hosts.set(owl, { adapter, badge, css, observer });
    adapter.setTheme(selected);
    return adapter;
  }
  function ensureHeroRoster() {
    const roster = card?.querySelector('#vmtHeroRoster');
    if (!roster) return;
    const heroes = sortedHeroes();
    const signature = heroes.map((hero) => hero.id).join('|');
    if (roster.dataset.signature === signature) return;
    roster.replaceChildren();
    roster.dataset.signature = signature;
    roster.dataset.roster = 'nine';
    for (const hero of heroes) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'vmt-hero-card';
      button.dataset.hero = hero.id;
      button.dataset.group = hero.group || '';
      button.setAttribute('aria-pressed', 'false');
      button.style.setProperty('--family-scale', String(hero.familyScale || 1));
      const thumb = doc.createElement('span');
      thumb.className = 'vmt-hero-thumb';
      thumb.setAttribute('aria-hidden', 'true');
      paintHeroThumb(thumb, hero);
      const name = doc.createElement('span');
      name.className = 'vmt-hero-name';
      name.dataset.heroName = hero.id;
      const role = doc.createElement('span');
      role.className = 'vmt-hero-role';
      role.dataset.heroRole = hero.id;
      const picked = doc.createElement('span');
      picked.className = 'vmt-hero-selected';
      picked.hidden = true;
      picked.dataset.heroSelected = hero.id;
      button.append(thumb, name, role, picked);
      button.addEventListener('click', () => selectHero(hero.id));
      roster.append(button);
    }
  }
  function mount() {
    const panel = doc.getElementById('settings-panel-appearance');
    if (!panel || card?.isConnected) return;
    panel.querySelector('.owl-avatar-plan')?.remove();
    card = doc.createElement('fieldset');
    card.className = 'vmt-settings';
    card.id = 'vabesMascotThemes';
    const legend = doc.createElement('legend');
    legend.id = 'vmtThemeLegend';
    card.append(legend);
    const main = doc.createElement('p');
    main.id = 'vmtMainCompanion';
    main.className = 'vmt-scope';
    const roster = doc.createElement('div');
    roster.className = 'vmt-hero-roster';
    roster.id = 'vmtHeroRoster';
    roster.setAttribute('role', 'group');
    const picker = doc.createElement('a');
    picker.className = 'vmt-main-picker-link';
    picker.href = '/mascot/preview?entry=settings&return=/%23settings';
    picker.target = '_blank';
    picker.rel = 'noopener';
    const link = doc.createElement('a');
    link.className = 'vmt-guide-link';
    link.href = '/mascot/preview';
    link.target = '_blank';
    link.rel = 'noopener';
    const liveLabel = doc.createElement('label');
    const live = doc.createElement('input');
    live.id = 'vmtLiveMotion';
    live.type = 'checkbox';
    live.onchange = () => {
      globalThis.VabesLiveMotion.save(globalThis.VabesLiveMotion.LIVE_KEY, live.checked ? 'on' : 'off');
      refresh();
    };
    const liveCopy = doc.createElement('span');
    liveCopy.id = 'vmtLiveMotionLabel';
    liveLabel.append(live, liveCopy);
    const motion = doc.createElement('select');
    motion.id = 'vmtMotionCharacter';
    for (const id of ['calm', 'balanced', 'playful']) motion.append(new Option('', id));
    motion.onchange = () => {
      globalThis.VabesLiveMotion.save(globalThis.VabesLiveMotion.CHARACTER_KEY, motion.value);
      refresh();
    };
    const styleLabel = doc.createElement('label');
    styleLabel.htmlFor = motion.id;
    styleLabel.id = 'vmtMotionCharacterLabel';
    const controls = doc.createElement('div');
    controls.className = 'vmt-live-controls';
    controls.append(liveLabel, styleLabel, motion);
    const scope = doc.createElement('p');
    scope.id = 'vmtThemeScope';
    scope.className = 'vmt-scope';
    const feedback = doc.createElement('p');
    feedback.id = 'vmtThemeFeedback';
    feedback.className = 'vmt-feedback';
    feedback.setAttribute('role', 'status');
    feedback.setAttribute('aria-live', 'polite');
    card.append(main, roster, controls, picker, scope, feedback, link);
    (panel.querySelector('.settings-card') || panel).append(card);
    ensureHeroRoster();
    updateLabels();
  }
  function activeHero() {
    const profile = globalThis.VabesMascotPreferences?.read?.().profile;
    if (profile?.skin === '2d' && profile.heroId) return globalThis.VabesTeamArt?.characters?.find((hero) => hero.id === profile.heroId) || null;
    return null;
  }
  function selectHero(heroId) {
    const preview = doc.documentElement.dataset.mascotPreview === 'true';
    const result = globalThis.VabesMascotPreferences?.save(heroId, { skin: '2d' });
    if (result?.ok && result.profile?.compatibilityTheme) {
      selected = result.profile.compatibilityTheme;
      for (const { adapter } of hosts.values()) adapter.setTheme(selected);
      if (!preview) {
        try {
          localStorage.setItem(STORAGE, selected);
          persisted = true;
        } catch {
          persisted = false;
        }
      }
    }
    updateLabels();
    const feedback = card?.querySelector('#vmtThemeFeedback');
    if (feedback) {
      feedback.textContent =
        result?.ok === false
          ? tr('Не удалось сохранить героя.', 'Could not save the hero.')
          : preview
            ? tr('Показан пример. Главный герой не изменён.', 'Preview only. The main hero is unchanged.')
            : result?.persisted === false
              ? tr('Выбрано на время этого сеанса; сохранение недоступно.', 'Selected for this session; saving is unavailable.')
              : tr('Герой сохранён для табло.', 'Hero saved for the dashboard.');
    }
    doc.dispatchEvent(new CustomEvent('vabes-mascot-theme', { detail: { theme: selected, persisted: result?.persisted !== false, scope: 'browser' } }));
    return result;
  }
  function updateLabels() {
    if (!card) return;
    ensureHeroRoster();
    const roster = card.querySelector('#vmtHeroRoster');
    const profileHero = activeHero();
    put(card.querySelector('legend'), tr('Герой на табло', 'Dashboard hero'));
    if (roster) roster.setAttribute('aria-label', tr('Девять героев команды', 'Nine team heroes'));
    for (const button of card.querySelectorAll('.vmt-hero-card')) {
      const hero = globalThis.VabesTeamArt?.characters?.find((item) => item.id === button.dataset.hero);
      if (!hero) continue;
      const pressed = profileHero?.id === hero.id;
      button.setAttribute('aria-pressed', String(pressed));
      button.setAttribute('aria-label', tr('Выбрать ', 'Select ') + heroText(hero, 'name'));
      put(button.querySelector('[data-hero-name="' + hero.id + '"]'), heroText(hero, 'name'));
      put(button.querySelector('[data-hero-role="' + hero.id + '"]'), heroText(hero, 'role'));
      const picked = button.querySelector('[data-hero-selected="' + hero.id + '"]');
      if (picked) {
        put(picked, tr('Выбран', 'Selected'));
        picked.hidden = !pressed;
      }
    }
    put(card.querySelector('#vmtLiveMotionLabel'), tr('Живой режим · иногда шалит сам', 'Lively mode · occasional antics'));
    card.querySelector('#vmtLiveMotion').checked = globalThis.VabesLiveMotion.enabled();
    put(card.querySelector('#vmtMotionCharacterLabel'), tr('Характер', 'Personality'));
    const character = card.querySelector('#vmtMotionCharacter');
    for (const [i, label] of [tr('Спокойный', 'Calm'), tr('Уравновешенный', 'Balanced'), tr('Игривый', 'Playful')].entries()) put(character.options[i], label);
    character.value = globalThis.VabesLiveMotion.character();
    const hero = profileHero || globalThis.VabesTeamArt?.characters?.find((entry) => entry.id === '01-vabes');
    const name = heroText(hero, 'name') || 'Vabes';
    put(
      card.querySelector('#vmtMainCompanion'),
      profileHero
        ? tr('Главный герой: ', 'Main hero: ') + name + ' · 2D'
        : tr('Главный герой: ', 'Main hero: ') + name + tr(' (по умолчанию)', ' (default)')
    );
    put(
      card.querySelector('#vmtThemeScope'),
      tr(
        'Выбранный герой сохраняется для табло и главного спутника. Скин оболочки подбирается автоматически. Герой Windows-виджета выбирается отдельно в разделе поведения.',
        'The selected hero is saved for the dashboard and main companion. The shell skin is chosen automatically. Choose the Windows widget hero separately in the behavior settings.'
      )
    );
    put(card.querySelector('.vmt-main-picker-link'), tr('Открыть лабораторию девяти героев ↗', 'Open the nine-character laboratory ↗'));
    put(card.querySelector('.vmt-guide-link'), tr('Посмотреть движения и все иконки ↗', 'Explore motion and activity icons ↗'));
  }
  function setTheme(value, save = true) {
    let next = known.includes(value) ? value : 'natural';
    const okay = next === 'natural' || Boolean(globalThis.VabesMascotMotion?.attach && globalThis.VabesThemeArt?.svg);
    const preview = doc.documentElement.dataset.mascotPreview === 'true';
    const shouldSave = save && !preview;
    const reconciled = shouldSave ? globalThis.VabesMascotPreferences?.reconcileTheme?.(next) : null;
    if (!okay) next = 'natural';
    for (const { adapter } of hosts.values()) if (!adapter.setTheme(next)) next = 'natural';
    if (!okay) for (const { adapter } of hosts.values()) adapter.setTheme('natural');
    selected = next;
    if (shouldSave) {
      if (reconciled?.ok === false) persisted = false;
      else
        try {
          localStorage.setItem(STORAGE, next);
          persisted = true;
        } catch {
          persisted = false;
        }
    }
    updateLabels();
    const feedback = card?.querySelector('#vmtThemeFeedback');
    if (feedback)
      feedback.textContent = !okay
        ? tr('Образ недоступен. Показан герой по умолчанию.', 'Appearance unavailable. Showing the default hero.')
        : preview && save
          ? tr('Показан пример. Главный герой не изменён.', 'Preview only. The main hero is unchanged.')
          : !persisted
            ? tr('Выбрано на время этого сеанса; сохранение недоступно.', 'Selected for this session; saving is unavailable.')
            : shouldSave
              ? tr('Облик сохранён для табло.', 'Dashboard appearance saved.')
              : '';
    doc.dispatchEvent(new CustomEvent('vabes-mascot-theme', { detail: { theme: selected, persisted, scope: 'browser' } }));
    return { theme: selected, persisted, scope: 'browser' };
  }
  function refreshMain(value) {
    for (const { adapter } of hosts.values()) adapter.setTheme('natural');
    return setTheme(value, false);
  }
  function presentationState(owner) {
    const preview = doc.documentElement.dataset.mascotPreview === 'true';
    let sectionHome = preview;
    if (!preview)
      try {
        sectionHome = typeof SEC !== 'undefined' ? SEC === 'home' : !!doc.getElementById('s-home')?.classList.contains('on');
      } catch {}
    const currentOwner = owner ?? doc.body.getAttribute('data-vabes-owl-owner') ?? globalThis.VabesDashboard?.status?.presentation?.owner;
    return { home: preview || (currentOwner === 'home' && sectionHome), visible: !doc.hidden };
  }
  function armExpiry(view) {
    const deadline = view.visible ? view.expiresAt : 0;
    if (deadline === armedExpiryAt) return;
    clearTimeout(expiryTimer);
    expiryTimer = 0;
    armedExpiryAt = deadline;
    if (deadline) expiryTimer = setTimeout(() => { expiryTimer = 0; armedExpiryAt = 0; renderActivity(); }, Math.max(1, deadline - thoughtWindow.now()));
  }
  function renderActivity() {
    thoughtWindow.presentation(presentationState());
    const view = thoughtWindow.read();
    const preview = doc.documentElement.dataset.mascotPreview === 'true';
    doc.querySelectorAll('.vmt-comic-activity').forEach((element) => element.remove());
    const comic = doc.querySelector('.owl-event-comic');
    const comicVisible = comic && !comic.hidden && comic.getClientRects().length > 0;
    for (const [owl, { badge }] of hosts) {
      if (!badge) continue;
      const homeHost = owl.id === 'brandOwl' && (preview || !!owl.closest('.vfh-figure'));
      paintBadge(badge, current, !view.visible || !homeHost || owl.hidden || !!comicVisible);
    }
    armExpiry(view);
  }
  function updateActivity(snapshot) {
    current = globalThis.VabesActivity?.derive(snapshot) || { id: null };
    for (const { adapter } of hosts.values()) adapter.configure?.({ activity: current.id });
    thoughtWindow.observe(current, snapshot, { ...presentationState(), connected: !!snapshot && !offline });
    const key = JSON.stringify([current.id, current.text, language()]);
    if (key !== lastActivityKey) {
      lastActivityKey = key;
      doc.dispatchEvent(new CustomEvent('vabes-mascot-activity', { detail: current }));
    }
    renderActivity();
    return current;
  }
  function readData() {
    try {
      return typeof D === 'undefined' ? null : D;
    } catch {
      return null;
    }
  }
  function updateLiveMotion(snapshot) {
    if (!liveMotion || doc.documentElement.dataset.mascotPreview === 'true') return;
    liveMotion.observe(snapshot);
    const owl = doc.getElementById('brandOwl');
    const adapter = hosts.get(owl)?.adapter;
    if (!owl || !adapter) return;
    let mode = 'on';
    let schedule;
    let motionOff = false;
    try {
      mode = localStorage.getItem('vabes.owl.presenceMode') || 'on';
      schedule = JSON.parse(localStorage.getItem('vabes.owl.quietSchedule') || 'null');
      motionOff = localStorage.getItem('tb6.owlMotion') === '0';
    } catch {}
    const night = globalThis.VabesOwlAudio?.composePresence?.({ mode, schedule })?.scheduledQuiet;
    const comic = doc.querySelector('.owl-event-comic');
    const speaking = (owl.talkTarget || 0) > 0.025 || adapter.director.listening;
    const flying = (owl.flight || 0) > 0.03 || !!owl.liftInfo;
    const blocked = speaking || flying || !!(comic && !comic.hidden && comic.getClientRects().length);
    if (blocked || mode === 'off' || mode === 'quiet' || night) adapter.configure({ activity: null });
    liveMotion.tick(adapter, {
      visible: presentationState().home && !owl.hidden && !doc.hidden && owl.onScreen !== false,
      reduced: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
      off: mode === 'off' || motionOff,
      quiet: mode === 'quiet' || night === true,
      working: snapshot?.summary?.working > 0,
      blocked,
    });
    if (adapter.director.active && adapter.director.managed) doc.dispatchEvent(new Event('vabes-live-motion'));
  }
  function refresh() {
    if (disposed || doc.hidden) return;
    for (const owl of doc.querySelectorAll('vabes-owl')) attach(owl);
    for (const [owl, value] of hosts)
      if (!owl.isConnected) {
        value.observer.disconnect();
        value.adapter.destroy();
        value.css.remove();
        value.badge?.box.remove();
        hosts.delete(owl);
      }
    mount();
    updateLabels();
    const data = readData();
    if (data !== lastData) {
      lastData = data;
      freshAt = Date.now();
      offline = false;
    }
    const snapshot = offline || !freshAt || Date.now() - freshAt > 20000 ? null : data;
    updateActivity(snapshot);
    updateLiveMotion(snapshot);
  }
  function schedule() {
    if (scheduled || disposed) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      refresh();
    });
  }
  const tree = new MutationObserver(schedule);
  tree.observe(doc.body, { childList: true, subtree: true });
  const onOffline = () => {
    offline = true;
    thoughtWindow.reset();
    updateActivity(null);
    updateLiveMotion(null);
  };
  const onPresentation = (event) => {
    thoughtWindow.presentation(presentationState(event.detail?.owner));
    renderActivity();
    schedule();
  };
  const presentationObserver = new MutationObserver(() => {
    thoughtWindow.presentation(presentationState());
    renderActivity();
    schedule();
  });
  presentationObserver.observe(doc.body, { attributes: true, attributeFilter: ['data-vabes-owl-owner'] });
  const homeSection = doc.getElementById('s-home');
  if (homeSection) presentationObserver.observe(homeSection, { attributes: true, attributeFilter: ['class', 'hidden'] });
  const onStorage = (e) => {
    if (e.key === STORAGE) setTheme(e.newValue, false);
    if (e.key === 'vabes.mascot.main.v1') updateLabels();
  };
  const onVisibility = () => {
    thoughtWindow.presentation(presentationState());
    renderActivity();
    clearInterval(timer);
    timer = 0;
    if (!doc.hidden && !disposed) {
      refresh();
      timer = setInterval(refresh, 1500);
    }
  };
  doc.addEventListener('vabes-data-offline', onOffline);
  doc.addEventListener('vabes-owl-presentation', onPresentation);
  doc.addEventListener('visibilitychange', onVisibility);
  globalThis.addEventListener('storage', onStorage);
  const onMainPreference = () => updateLabels();
  doc.addEventListener('vabes-mascot-main', onMainPreference);
  function destroy() {
    if (disposed) return;
    disposed = true;
    clearInterval(timer);
    clearTimeout(expiryTimer);
    thoughtWindow.reset();
    tree.disconnect();
    presentationObserver.disconnect();
    doc.removeEventListener('vabes-data-offline', onOffline);
    doc.removeEventListener('vabes-owl-presentation', onPresentation);
    doc.removeEventListener('visibilitychange', onVisibility);
    globalThis.removeEventListener('storage', onStorage);
    doc.removeEventListener('vabes-mascot-main', onMainPreference);
    for (const { adapter, badge, css, observer } of hosts.values()) {
      observer.disconnect();
      adapter.destroy();
      badge?.box.remove();
      css.remove();
    }
    hosts.clear();
    doc.querySelectorAll('.vmt-comic-activity').forEach((element) => element.remove());
    card?.remove();
    style.remove();
  }
  globalThis.VabesMascotThemes = Object.freeze({
    setTheme,
    refreshMain,
    updateActivity,
    refresh,
    attach,
    destroy,
    get theme() {
      return selected;
    },
    get activity() {
      return current;
    },
    get thought() {
      return thoughtWindow.read();
    },
    get hostCount() {
      return hosts.size;
    },
    storageKey: STORAGE,
  });
  globalThis.addEventListener('pagehide', (e) => {
    if (!e.persisted) destroy();
  });
  customElements.whenDefined('vabes-owl').then(() => {
    refresh();
    setTheme(selected, false);
    onVisibility();
  });
})();
