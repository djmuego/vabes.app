/* Explicit silent demo fixtures. The preview has no provider, microphone or control endpoint. */
let D = {lanes: [], decisions: []};
(() => {
 'use strict';
 const owl = document.getElementById('brandOwl'), api = globalThis.VabesMascotThemes;
 const team = globalThis.VabesPreviewTeam, teamArt = globalThis.VabesTeamArt;
 const skins = globalThis.VabesPreviewSkins;
 const motion = globalThis.VabesMascotMotion, reduced = matchMedia('(prefers-reduced-motion: reduce)');
 const $ = id => document.getElementById(id);
 const stage = document.querySelector('.stage'), figure = document.querySelector('.figure');
 const traveller=globalThis.VabesSceneTravel?.create(owl,figure);
 const scenes = (motion?.scenes || []).filter(scene => scene && typeof scene.id === 'string');
 const groups = {all: ['Все сцены', 'All scenes'], flight: ['Движение', 'Movement'], work: ['Работа', 'Work'], conversation: ['Общение', 'Conversation'], life: ['Характер', 'Personality'], body: ['Тело и трюки', 'Body and tricks'], ship:['Корабль и сигналы','Ship and signals'],props:['Предметы и шалости','Props and antics']};
 const names = {calm: ['Спокойствие', 'Calm'], working: ['Работа', 'Working'], thinking: ['Размышление', 'Thinking'], attention: ['Вопрос', 'Question'], happy: ['Радость', 'Joy'], 'new-answer': ['Новый ответ', 'New answer'], resting: ['Отдых', 'Resting'], offline: ['Нет связи', 'Offline']};
 const details = {
  calm: ['Подведите курсор. Глаза ведут, голова мягко следует.', 'Move the pointer. The eyes lead; the head gently follows.'],
  working: ['Базовое внимание к работе между сценами.', 'A focused base mood between scenes.'],
  thinking: ['Небольшой наклон головы, без резких поворотов.', 'A small, bounded curious head tilt.'],
  attention: ['Нужен человек. Текст вопроса остаётся главным.', 'A person is needed. The question text stays foremost.'],
  happy: ['Тёплая короткая реакция на хороший результат.', 'A gentle response to a positive result.'],
  'new-answer': ['Демонстрация: записан ответ. Небольшая радость.', 'Demo: an answer was recorded. A little joy.'],
  resting: ['Медленное дыхание и прикрытые глаза.', 'Slow breathing and sleepy eyes.'],
  offline: ['Спокойное ожидание связи без тревожного шума.', 'Quietly waiting for a connection.']
 };
 let activeDemo = null;
 const moodScenes={calm:'stretch',working:'desk-type',thinking:'working-think',attention:'attention-flag',happy:'celebrate','new-answer':'answer-arrived',resting:'nap',offline:'bored'};
 const activityScenes={planning:'working-think',analysis:'working-read',coding:'working-build',architecture:'working-think',testing:'working-review',debugging:'oops',review:'working-review',documentation:'working-write',waiting:'bored','owner-decision':'attention-flag'};
 let demoEvent = 0, lang = 'ru', paused = false, mood = 'calm', frame = 0;
 let lastTime = 0, lastDraw = -Infinity, labTime = 0, frames = 0, visible = true, dead = false, hasDrawn = false;
 let selected = scenes.find(scene => scene.id === 'ship-buttons-calm')?.id || scenes[0]?.id || '';
 let category = 'ship', showcase = false, showcasePool = null, nextShowcase = Infinity, lookUntil = -Infinity;
 const tr = (ru, en) => lang === 'en' ? en : ru;
 const sceneById = id => scenes.find(scene => scene.id === id);
 let attachedAdapter = null,follow=null;
 const supportsMotion = () => !team || team.supportsMotion === true;
 const adapter = () => { if (dead) return attachedAdapter; if (!supportsMotion()) return null; const current = team ? team.adapter : api.attach?.(owl); if (current) attachedAdapter = current; return attachedAdapter; };
 const read = () => adapter()?.director?.read?.() || {id: null, phase: 'idle', progress: 0, active: false, sequence: 0};
 const running = () => !dead && supportsMotion() && !paused && !reduced.matches && !document.hidden && (visible || traveller?.active || follow?.active) && owl.isConnected;
 const hoverAppearance = () => globalThis.VabesThemeArt.capabilities(api.theme)?.hover === true;
 const themedNames = {
  robot: {
   takeoff: ['Прыжок и возвращение', 'Hop and return'], hover: ['Баланс на опоре', 'Balance on the perch'],
   'glide-left': ['Наклон влево', 'Lean left'], 'glide-right': ['Наклон вправо', 'Lean right'],
   land: ['Посадка после прыжка', 'Land after a hop'], 'land-from-above': ['Высокий прыжок и посадка', 'Higher hop and landing'],
   preen: ['Проверяет корпус', 'Inspect the shell']
  },
  'hologram-classic': {
   'step-left': ['Скольжение влево', 'Float left'], 'step-right': ['Скольжение вправо', 'Float right'],
   preen: ['Выравнивает световые грани', 'Align light segments']
  }
 };
 const sceneLabel = scene => scene ? themedNames[api.theme]?.[scene.id]?.[lang === 'en' ? 1 : 0] || scene[lang] || scene.id : '';

 let referenceKind = 'master', unsubscribeTeam = null, referenceRevision = 0;
 let thoughtTimer = 0, thoughtEntry = null;
 let greetingScene = false;
 const voiceKey = 'vabes.preview.voice.v1';
 let greetingVolume = .45;
 try { const saved = JSON.parse(localStorage.getItem(voiceKey) || '{}'); if (typeof saved.volume === 'number' && Number.isFinite(saved.volume)) greetingVolume = Math.min(1, Math.max(0, saved.volume)); } catch {}
 const greeting = globalThis.VabesCharacterGreetings?.create({getHero: () => team?.hero, getLanguage: () => lang, getVolume: () => greetingVolume, onState: onGreetingState});
 const heroText = (hero, field) => hero?.[field + (lang === 'en' ? 'En' : 'Ru')] || '';
 const safeReference = value => typeof value === 'string' && (skins?.ownsSource(value) || /^\/mascot\/team\/refs\/[a-z0-9-]+\/(?:master|turnaround)\.png$/.test(value)) ? value : '';
 const referenceFor = hero => skins ? {master: skins.source(hero?.id)} : hero?.reference || {};
 const familyName = id => { const family = skins?.families.find(item => item.id === skins.familyFor(id)); return family?.[lang === 'en' ? 'labelEn' : 'labelRu'] || ''; };
 const familySelect = $('referenceFamily');
 const familyCollection = $('familyCollection');
 if (skins && $('familyCollectionButtons')) $('familyCollectionButtons').replaceChildren(...skins.families.map(family => {
  const button = document.createElement('button'); button.type = 'button';
  button.dataset.referenceFamily = family.id; button.setAttribute('aria-pressed','false'); return button;
 }));
 const familyButtons = [...document.querySelectorAll('[data-reference-family]')];
 function showFamily(family) {
  if (!skins?.selectFamily(family)) return false;
  referenceKind = 'master';
  team.setStyle('3d-reference');
  renderTeam();
  return true;
 }
 if (familyCollection) familyCollection.hidden = !skins;
 for (const button of familyButtons) button.onclick = () => showFamily(button.dataset.referenceFamily);
 if (familySelect && skins) {
  familySelect.onchange = () => { referenceKind = 'master'; skins.select(team.hero.id, familySelect.value); };
  const unsubscribeSkins = skins.subscribe(() => { if (!dead) renderTeam(); });
  globalThis.addEventListener('pagehide', event => { if (!event.persisted) unsubscribeSkins(); });
 }
 function clearThought() {
  clearTimeout(thoughtTimer); thoughtTimer = 0; thoughtEntry = null;
  $('previewThought').hidden = true;
  delete $('previewThought').dataset.activity;delete $('previewThought').dataset.funIcon;$('previewThought').querySelector('.interaction-icon')?.remove();
 }
 function showThought(entry) {
  clearThought();
  if (!supportsMotion()) return;
  thoughtEntry = entry;
  $('previewThoughtText').textContent = entry[lang];
  $('previewThought').setAttribute('aria-label', tr('Пример: ', 'Demo: ') + entry[lang]);
  $('previewThought').dataset.activity = entry.id;
  $('previewThoughtImage').hidden = false;
  if(entry.demo){$('previewThoughtImage').hidden=true;$('previewThought').dataset.funIcon=entry.id;$('previewThought').append(interactionIcon(entry));$('previewThought').hidden=false;thoughtTimer=setTimeout(clearThought,4000);return;}
  $('previewThoughtImage').src = '/mascot/icons/' + entry.id + '-96.webp';
  $('previewThoughtImage').srcset = '/mascot/icons/' + entry.id + '-96.webp 1x, /mascot/icons/' + entry.id + '-192.webp 2x';
  $('previewThought').hidden = false;
  thoughtTimer = setTimeout(clearThought, 4000);
 }
 function updateReference() {
  const reference = referenceFor(team?.hero);
  const image = $('heroReference'), message = $('referenceMessage'), generation = ++referenceRevision;
  $('referenceGroup').hidden = !!skins;
  $('referenceFamilyControl').hidden = !skins;
  if (skins) {
   put('referenceFamilyLabel', tr('Семейство всей команды', 'Family for the whole team'));
   familySelect.replaceChildren(...skins.families.map(family => {
    const option = document.createElement('option'); option.value = family.id;
    option.textContent = family[lang === 'en' ? 'labelEn' : 'labelRu']; return option;
   }));
   familySelect.value = skins.familyFor(team.hero.id);
   put('referenceFamilyNote', tr('Один выбор для всех девяти героев. Имена и роли сохраняются.', 'One selection for all nine heroes. Names and roles stay the same.'));
  }
  for (const button of document.querySelectorAll('[data-reference-view]')) button.setAttribute('aria-pressed', String(button.dataset.referenceView === referenceKind));
  $('referenceMaster').disabled = !safeReference(reference.master);
  $('referenceTurnaround').disabled = !safeReference(reference.turnaround);
  if (supportsMotion()) { image.removeAttribute('src'); message.hidden = true; return; }
  const source = safeReference(reference[referenceKind]);
  image.hidden = !source; message.hidden = !!source;
  message.textContent = tr('Референс недоступен для этого вида.', 'The reference is unavailable for this view.');
  image.alt = heroText(team?.hero, 'name') + (skins ? ' · ' + familyName(team.hero.id) : '') + (referenceKind === 'turnaround' ? tr(' — четыре ракурса 3D-референса', ' — four-view 3D reference') : tr(' — основной 3D-референс', ' — master 3D reference'));
  image.onerror = () => {
   if (dead || generation !== referenceRevision || supportsMotion()) return;
   image.hidden = true; message.hidden = false;
   message.textContent = tr('Не удалось загрузить референс. Выберите другой вид или вернитесь в 2D.', 'The reference could not be loaded. Choose another view or return to 2D.');
  };
  if (source && image.getAttribute('src') !== source) image.src = source;
  else if (!source) image.removeAttribute('src');
 }
 function renderGreeting() {
  const state = greeting?.read() || {status: 'text-only', muted: false};
  const caption = state.heroId === team?.hero?.id && state.language === lang && state.caption ? state.caption : heroText(team?.hero, 'greeting');
  put('greetingCaption', caption.replace(/Адам(?:а|у|ом|е)?(?=[\s.,!?—–:;]|$)/g,'Adam').replace(/Вабес(?:а|у|ом|е)?/g,'Vabes').replace(/Патч(?:а|у|ем|е)?/g,'Patch').replace(/Пип(?:а|у|ом|е)?/g,'Pip').replace(/Соф(?:а|ы|е|у|ой)/g,'Sofa').replace(/Ад(?:а|ы|е|у|ой)/g,'Ada').replace(/Эви/g,'Evi').replace(/Ори/g,'Ori').replace(/Бид(?:а|у|ом|е)?/g,'Bik').replace(/Биго|Бик/g,'Bik'));
  const messages = {
   idle: ['Нажмите на героя или на «Послушать приветствие».', 'Click a character or “Play introduction”.'],
   starting: ['Подготовка локального приветствия…', 'Starting the local introduction…'],
   speaking: ['Звучит приветствие героя.', 'The character introduction is playing.'],
   finished: ['Приветствие завершено.', 'Introduction finished.'],
   'text-only': ['Звук приветствия недоступен. Приветствие можно прочитать выше.', 'Introduction audio is unavailable. Read the introduction above.'],
   muted: ['Голос выключен. Приветствие остаётся текстом.', 'Voice is muted. The introduction remains available as text.'],
   stopped: ['Приветствие остановлено. Нажмите, чтобы послушать снова.', 'Introduction stopped. Click to replay.']
  };
  const status = state.status === 'idle' && !greeting?.available ? 'text-only' : state.status;
  put('greetingStatus', (messages[status] || messages.idle)[lang === 'en' ? 1 : 0]);
  put('greetingMute', state.muted ? tr('Голос выключен', 'Voice muted') : tr('Голос включён', 'Voice on'));
  $('greetingMute').setAttribute('aria-pressed', String(state.muted));
  $('greetingReplay').disabled = state.muted;
  $('stageGreetingReplay').disabled = state.muted;
  $('greetingVolume').value = String(Math.round(greetingVolume * 100));
  $('greetingVolumeValue').textContent = Math.round(greetingVolume * 100) + '%';
  $('greetingStatus').dataset.voiceState = state.status;
  stage.dataset.greetingActive = String(state.active === true);
 }
 function onGreetingState(state) {
  renderGreeting();
  if (state.active && !greetingScene && running()) {
   showcase = false; showcasePool = null; nextShowcase = Infinity; $('speechDemo').checked = false;
   adapter()?.play?.('speaking', {loop: true, speed: 1, intensity: .6}); greetingScene = true;
   sync();
  } else if (!state.active && greetingScene) {
   greetingScene = false; owl.talk?.(0); attachedAdapter?.stop?.();
   if (!dead) sync();
  }
 }
 const personalMoves = {
  '01-vabes': {scene:'ship-aura-check', title:['Проверить энергию корабля','Check ship energy']},
  '03-ada': {scene:'working-build', title:['Собрать голограмму','Build a hologram']},
  '02-bid': {scene:'ship-repair', title:['Подтянуть крепление','Tighten a fitting']},
  '05-evi': {scene:'ship-shield', title:['Поднять защиту','Raise the shield']},
  '06-sofa': {scene:'prop-paperplane', title:['Отправить записку самолётиком','Send a paper-plane note']},
  '04-ori': {scene:'ship-route', title:['Проложить маршрут','Plot a route']},
  '09-adam': {scene:'ship-tablet', title:['Сверить проверки на планшете','Run through tablet checks']},
  '07-pip': {scene:'twins-spar', cue:'snowball-left', title:['Бросить снежок влево','Throw a snowball left']},
  '08-patch': {scene:'catch', cue:'snowball-catch', title:['Поймать снежок','Catch a snowball']}
 };
 const personalMove = $('personalMove');
 personalMove.onclick = () => {
  const move = personalMoves[team?.hero?.id];
  if (move) playScene(move.scene, false, {cue: move.cue, once: true});
 };
 const logoDot = $('oriLogoDot');
 const wordmark = logoDot.closest('.team-wordmark');
 const logoHero = team?.characters.find(hero => hero.logoGlyph === '.');
 function selectWordmarkHero(id) {
  if (team.hero?.id === id) return;
  referenceKind = 'master';
  resetTeamPlayback();
  team.selectHero(id);
 }
 if (logoHero) {
  const halves = {
   before: wordmark.querySelector('[data-wordmark-half="before"]'),
   after: wordmark.querySelector('[data-wordmark-half="after"]')
  };
  for (const half of Object.values(halves)) half.replaceChildren();
  for (const hero of [...team.characters].sort((a, b) => a.logoOrder - b.logoOrder)) {
   if (hero.id === logoHero.id) continue;
   const token = document.createElement('button');
   token.type = 'button';
   token.className = 'team-wordmark-token';
   token.onclick = () => selectWordmarkHero(hero.id);
   token.dataset.logoHero = hero.id;
   const figure = document.createElement('span');
   figure.className = 'team-wordmark-figure';
   figure.innerHTML = teamArt.svg(hero.id, 'preview-logo-' + hero.id);
   const letter = document.createElement('span');
   letter.className = 'team-wordmark-glyph';
   letter.textContent = hero.initial;
   token.append(figure, letter);
   const half = hero.logoOrder < logoHero.logoOrder ? halves.before : halves.after;
   half.append(token);
  }
  logoDot.dataset.logoHero = logoHero.id;
  logoDot.querySelector('.team-wordmark-figure').innerHTML = teamArt.svg(logoHero.id, 'preview-logo-ori');
  // Crop the wordmark copies to the artwork, so padding in each source SVG
  // does not affect the height or baseline of its character.
  const figures = [...wordmark.querySelectorAll('.team-wordmark-figure > svg')];
  const bounds = figures.map(svg => {
   for (const part of svg.querySelectorAll('[data-part="shadow"], [data-part="aura"], [data-part="anchor-light"], [data-part="sparkle"]')) part.remove();
   return {svg, box: svg.getBBox()};
  }).filter(({box}) => box.width > 0 && box.height > 0);
  const aspect = Math.max(1, ...bounds.map(({box}) => box.width / box.height));
  for (const {svg, box} of bounds) {
   const width = box.height * aspect;
   svg.setAttribute('viewBox', [box.x + (box.width - width) / 2, box.y, width, box.height].join(' '));
  }
  logoDot.onclick = () => selectWordmarkHero(logoHero.id);
 }

 const wordmark2d = new Map([...wordmark.querySelectorAll('[data-logo-hero]')].map(token => [token.dataset.logoHero, token.querySelector('.team-wordmark-figure').innerHTML]));
 function renderTeam() {
  if (!team) return;
  put('familyCollectionTitle', tr('Семейства 3D-образов', '3D appearance families'));
  put('familyCollectionNote', tr('Нажмите на семейство — увидите всех девятерых.', 'Choose a family to see all nine heroes.'));
  for (const button of familyButtons) {
   const family = skins?.families.find(item => item.id === button.dataset.referenceFamily);
   button.textContent = family?.[lang === 'en' ? 'shortEn' : 'shortRu'] || family?.[lang === 'en' ? 'labelEn' : 'labelRu'] || '';
   button.title = family?.[lang === 'en' ? 'labelEn' : 'labelRu'] || '';
   button.setAttribute('aria-pressed', String(team.style === '3d-reference' && team.characters.every(hero => skins?.familyFor(hero.id) === button.dataset.referenceFamily)));
  }
  const mainGrid = $('mainTeamGrid'), reserveGrid = $('reserveTeamGrid');
  mainGrid.replaceChildren(); reserveGrid.replaceChildren();
  $('teamGrid').dataset.roster = 'nine';
  for (const token of wordmark.querySelectorAll('[data-logo-hero]')) {
   const name = team.characters.find(hero => hero.id === token.dataset.logoHero)?.nameEn;
   const label = tr('Выбрать ', 'Select ') + name;
   token.setAttribute('aria-label', label);
   token.setAttribute('aria-pressed', String(team.hero?.id === token.dataset.logoHero));
   token.title = label;
   const figure = token.querySelector('.team-wordmark-figure');
   const family = team.style === '3d-reference' ? skins?.familyFor(token.dataset.logoHero) : '';
   if (family && figure.dataset.family !== family) {
    const image = document.createElement('img');
    image.src = skins.source(token.dataset.logoHero); image.alt = ''; image.decoding = 'async';
    figure.replaceChildren(image); figure.dataset.family = family;
   } else if (!family && figure.dataset.family) {
    figure.innerHTML = wordmark2d.get(token.dataset.logoHero) || '';
    delete figure.dataset.family;
   }
  }
  for (const hero of [...team.characters].sort((a, b) => (a.logoOrder || a.rank || 99) - (b.logoOrder || b.rank || 99))) {
   const button = document.createElement('button');
   button.type = 'button'; button.className = 'team-card'; button.dataset.hero = hero.id;
   button.setAttribute('aria-pressed', String(team.hero?.id === hero.id));
   const thumbnail = document.createElement('span'); thumbnail.className = 'team-thumbnail'; thumbnail.setAttribute('aria-hidden', 'true');
   button.dataset.group = hero.group; button.dataset.rank = String(hero.rank || ''); button.dataset.seniority = hero.seniority || '';
   button.dataset.hierarchyLevel = String(hero.hierarchyLevel ?? '');
   button.style.setProperty('--family-scale', String(hero.familyScale || 1));
   thumbnail.dataset.style = team.style;
   if (team.style === '3d-reference') {
    const source = safeReference(referenceFor(hero).master);
    const image = document.createElement('img');
    image.alt = ''; image.loading = 'lazy'; image.decoding = 'async'; image.width = 56; image.height = 56;
    if (source) {
     image.src = source;
     image.onerror = () => { if (!image.isConnected) return; image.hidden = true; thumbnail.dataset.unavailable = 'true'; thumbnail.textContent = hero.initial || ''; button.title = tr('Изображение недоступно: ', 'Image unavailable: ') + heroText(hero, 'name'); };
     thumbnail.append(image);
    } else { thumbnail.textContent = hero.initial || ''; thumbnail.dataset.unavailable = 'true'; }
   } else {
    const markup = teamArt?.svg?.(hero.id, 'preview-thumb-' + hero.id);
    if (markup) thumbnail.innerHTML = markup; else thumbnail.textContent = hero.initial || '';
   }
   const copy = document.createElement('span'); copy.className = 'team-card-copy';
   const heading = document.createElement('span'); heading.className = 'team-card-heading';
   const name = document.createElement('strong'); name.textContent = heroText(hero, 'name');
   const initial = document.createElement('span'); initial.className = 'team-card-initial'; initial.textContent = hero.initial || '';
   heading.append(name, initial);
   const role = document.createElement('span'); role.className = 'team-card-role'; role.textContent = heroText(hero, 'role');
   const group = document.createElement('span'); group.className = 'team-card-group'; group.textContent = (hero.rank ? hero.rank + ' · ' : '') + (heroText(hero, 'rankLabel') || (hero.group === 'reserve' ? tr('Резерв', 'Reserve') : tr('Основной состав', 'Main team')));
   const selectedLabel = document.createElement('span'); selectedLabel.className = 'team-card-selected'; selectedLabel.textContent = tr('Выбран', 'Selected'); selectedLabel.hidden = team.hero?.id !== hero.id;
   copy.append(heading, role, group, selectedLabel); button.append(thumbnail, copy);
   if (team.style === '3d-reference' && skins) {
    const family = document.createElement('span'); family.className = 'team-card-family';
    family.textContent = familyName(hero.id); copy.append(family);
   }
   button.onclick = event => {
    if (dead) return;
    referenceKind = 'master';
    if (team.hero?.id !== hero.id) { resetTeamPlayback(); team.selectHero(hero.id); }
    else updateReference();
    greeting?.speak(event);
   };
   (hero.group === 'reserve' ? reserveGrid : mainGrid).append(button);
  }
  const hero = team.hero;
  const move = personalMoves[hero?.id];
  if (move) put('personalMove', tr('Фирменный жест · ', 'Signature move · ') + tr(...move.title));
  personalMove.hidden = !move || !supportsMotion();
  put('heroName', heroText(hero, 'name')); put('selectedHeroName', heroText(hero, 'name')); put('selectedHeroRole', heroText(hero, 'role')); put('meetLinkName', heroText(hero, 'name'));  put('heroInitial', hero?.initial || '');
  put('heroRole', heroText(hero, 'role'));
  put('heroRank', tr('Ранг в легенде команды: ', 'Team story rank: ') + (hero?.rank ? hero.rank + ' · ' : '') + heroText(hero, 'rankLabel'));
  put('heroStory', heroText(hero, 'story')); put('heroMotto', heroText(hero, 'motto')); renderGreeting();
  put('heroGroup', hero?.group === 'reserve' ? tr('РЕЗЕРВ', 'RESERVE') : tr('ОСНОВНОЙ СОСТАВ', 'MAIN TEAM'));
  $('heroSkills').replaceChildren();
  for (const skill of hero?.[lang === 'en' ? 'skillsEn' : 'skillsRu'] || []) {
   const item = document.createElement('li'); item.textContent = skill; $('heroSkills').append(item);
  }
  if (/^#[0-9a-f]{6}$/i.test(hero?.color || '')) stage.style.setProperty('--hero-accent', hero.color);
  stage.dataset.hero = hero?.id || ''; stage.dataset.style = team.style;
  figure.dataset.hero = hero?.id || ''; figure.dataset.style = team.style;
  const reference = !supportsMotion();
  owl.hidden = reference; $('referenceView').hidden = !reference;
  document.querySelector('.perch').hidden = reference || !globalThis.VabesThemeArt.capabilities(api.theme)?.feet;
  const contact = hero?.rig?.footContacts?.left?.y;
  const bottom = Number.isFinite(contact) ? 22 + 320 - contact : ({natural: 64, robot: 59, hologram: 58})[api.theme] || 52;
  figure.style.setProperty('--team-perch-bottom', bottom + 'px');
  for (const button of document.querySelectorAll('button[data-style]')) button.setAttribute('aria-pressed', String(button.dataset.style === team.style));
  for (const selector of ['.motion-controls', '.quick-controls', '.ship-quick-controls', '.stage-ambient', '.companion-follow-control', '.demo-return', '.scene-status', '.state-title', '.state-detail', '#sceneReadout', '.stage-scene-picker', '.body-catalogue', '.body-lab', '.motion-lab', '.states', '.activities']) {
   const element = document.querySelector(selector); if (element) element.hidden = reference;
  }
  put('stageMode', reference ? tr('3D · СТАТИЧНЫЙ РЕФЕРЕНС', '3D · STATIC REFERENCE') : tr('2D · ЛАБОРАТОРИЯ ДВИЖЕНИЯ', '2D · MOTION LABORATORY'));
  follow?.setSupported?.(!reference);if(reference)traveller?.reset();
  if (reference) put('stageFoot', skins ? tr(`${skins.families.length * team.characters.length} обликов · 9 героев. Статичные референсы для моделей и анимации в Blender.`, `${skins.families.length * team.characters.length} appearances · 9 heroes. Static references for models and animation in Blender.`) : tr('Статичный референс выбранного героя. Основной вид и четыре ракурса показывают форму; движение доступно в 2D.', 'A static reference of the selected hero. Master and four views show its form; motion is available in 2D.'));
  updateReference();
 }
 function resetTeamPlayback() {
  greeting?.cancel();$('demoReturn').hidden=true;
  cancelAnimationFrame(frame); frame = 0;
  showcase = false; showcasePool = null; paused = false; nextShowcase = Infinity; lookUntil = -Infinity;
  $('ambient').checked = true; $('speechDemo').checked = false; $('sceneLoop').checked = false;
  owl.talk?.(0); attachedAdapter?.configure?.({demo: true, ambient: false}); attachedAdapter?.stop?.();
  clearThought(); mood = 'calm'; owl.setEmotion('calm'); hasDrawn = false;
  D = {lanes: [], decisions: []};
  for (const button of document.querySelectorAll('.activity-card')) button.setAttribute('aria-pressed', 'false');
  for (const button of document.querySelectorAll('button[data-mood]')) button.setAttribute('aria-pressed', String(button.dataset.mood === 'calm'));
 }
 function onTeamChange() {
  if (dead) return;
  resetTeamPlayback();
  if (supportsMotion()) attachedAdapter = team.adapter;
  labels(); sync();
 }

 function put(id, value) { const el = $(id); if (el && el.textContent !== value) el.textContent = value; }
 function sourceLabel() {
  put('sourceNote', D && (D.lanes?.length || D.decisions?.length) ?
   tr('Демонстрационный пример. Работа не запускается.', 'Demonstration fixture. No work is started.') :
   tr('Нейтральное состояние. Работа не запускается.', 'Neutral state. No work is started.'));
 }
 function controls() {
  const unavailable = !supportsMotion() || typeof adapter()?.play !== 'function' || !selected;
  $('pause').setAttribute('aria-pressed', String(paused || reduced.matches));
  put('pause', reduced.matches ? tr('Меньше движения', 'Reduced motion') : paused ? tr('Продолжить', 'Resume') : tr('Пауза', 'Pause'));
  $('pause').disabled = !supportsMotion() || reduced.matches;
  $('playOnce').disabled = unavailable || reduced.matches;
  personalMove.disabled = unavailable || reduced.matches;
  $('sceneSelect').disabled=unavailable || reduced.matches;
  for(const id of ['buttonsCalm','buttonsRush','buttonsLazy','cueSelect'])$(id).disabled=unavailable || reduced.matches;
  $('hop').disabled = unavailable || paused || reduced.matches;
  $('lookUp').disabled = !supportsMotion() || paused || reduced.matches;
  for(const id of ['raiseArms','liftWeights','boxNow'])$(id).disabled=unavailable || reduced.matches;
  $('showcase').disabled = unavailable || reduced.matches;
  $('bodyShowcase').disabled = unavailable || reduced.matches;
  $('bodyShowcase').setAttribute('aria-pressed',String(showcase && showcasePool !== null));
  put('bodyShowcase',showcase && showcasePool ? tr('Остановить трюки','Stop the tricks') : tr('Показать все трюки','Show every trick'));
  for(const button of document.querySelectorAll('.body-action'))button.disabled=unavailable || reduced.matches;
  $('showcase').setAttribute('aria-pressed', String(showcase));
  put('showcase', showcase ? tr('Остановить автопоказ', 'End showcase') : tr('Автопоказ', 'Showcase'));
  if (!sceneById(selected)?.loopable) $('sceneLoop').checked = false;
  $('sceneLoop').disabled = showcase || !sceneById(selected)?.loopable;
  if (!$('sceneLoop').disabled && $('sceneLoop').checked) $('playOnce').textContent = tr('Начать повтор', 'Start loop');
  else put('playOnce', tr('Показать один раз', 'Play once'));
  $('ambient').disabled = !supportsMotion() || reduced.matches;
  $('speechDemo').disabled = !supportsMotion() || reduced.matches;
  $('stop').disabled = !supportsMotion();
  for (const id of ['sceneSpeed','sceneIntensity','characterMode']) $(id).disabled = !supportsMotion();
  for (const button of document.querySelectorAll('button[data-mood],button[data-scene],.activity-card,#neutral')) button.disabled = !supportsMotion();
  put('speedValue', Number($('sceneSpeed').value).toFixed(1) + '×');
  put('intensityValue', Math.round(Number($('sceneIntensity').value) * 100) + '%');
 }
 const bodyGlyphs={
  sport:'<path d="M6 16h20M4 11h5v10H4zM23 11h5v10h-5zM1 13v6m30-6v6"/>',
  boxing:'<path d="M9 23c-4-1-6-4-5-9l1-6c1-4 5-5 7-2 3-3 8-2 9 2 5 0 7 6 4 10l-5 6M9 23v5h11v-5zM9 9v7m6-9v8"/>',
  walk:'<circle cx="18" cy="5" r="3"/><path d="m15 10 5 1 3 7h5m-13-8-5 8-7 1m12-2 3 6-4 8m4-8 7 6m-15-11 4 3"/>',
  music:'<path d="M12 24V7l16-3v17M12 11l16-3"/><ellipse cx="7" cy="25" rx="5" ry="4"/><ellipse cx="23" cy="22" rx="5" ry="4"/>',
  play:'<circle cx="8" cy="8" r="3"/><circle cx="23" cy="5" r="3"/><circle cx="25" cy="18" r="3"/><path d="M4 27c2-7 7-7 11-1m2 0c2-7 7-7 11 0M13 5l4-1M5 15l2 3m12-5 2 2"/>',
  tablet:'<rect x="5" y="3" width="22" height="28" rx="3"/><path d="M10 10h12M10 15h12M10 20h8"/><circle cx="16" cy="27" r="1"/>',
  hologram:'<path d="m16 3 12 7v14l-12 7L4 24V10ZM16 3v14m-12-7 12 7 12-7M16 17v14"/>',
  console:'<path d="M6 9h20l5 16H1ZM1 25v5h30v-5M11 13h10v5H11Z"/><circle cx="7" cy="22" r="2"/><circle cx="25" cy="22" r="2"/>',
  hands:'<circle cx="16" cy="10" r="4"/><path d="M16 15v9m0-7-8-6-3-7m11 13 8-6 3-7M16 24l-6 6m6-6 6 6"/>'
 };
 function renderBodyScenes(){
  const grid=$('bodySceneGrid');grid.replaceChildren();
  for(const scene of scenes.filter(item=>item.group==='body')){
   const button=document.createElement('button');button.type='button';button.className='body-action';button.dataset.bodyScene=scene.id;
   const icon=document.createElement('span');icon.className='body-action-icon';icon.setAttribute('aria-hidden','true');
   const kind=/dumbbell|warmup|squat|flex|stretch/.test(scene.id)?'sport':/boxing|duck/.test(scene.id)?'boxing':/walk|march|tiptoe|balance/.test(scene.id)?'walk':/dance|guitar/.test(scene.id)?'music':/juggle|peekaboo|facepalm/.test(scene.id)?'play':'hands';
   icon.innerHTML='<svg viewBox="0 0 32 34" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+bodyGlyphs[kind]+'</svg>';
   const title=document.createElement('strong');title.textContent=sceneLabel(scene);
   const detail=document.createElement('small');detail.textContent=Number(scene.duration).toLocaleString(lang==='ru'?'ru-RU':'en-US')+tr(' с · нажмите для показа','s · click to play');
   button.append(icon,title,detail);button.setAttribute('aria-pressed',String(read().active&&read().id===scene.id));
   button.onclick=()=>{if(playScene(scene.id)){revealReaction('#body-lab');put('bodyResponse',(team?.hero?.nameEn||'Vabes')+' · '+sceneLabel(scene));}};
   grid.append(button);
  }
  put('bodyCount',scenes.filter(item=>item.group==='body').length+tr(' новых сцен',' new scenes'));
  put('bodyResponse',(team?.hero?.nameEn||'Vabes')+' · '+tr('Выберите движение. Всё начинается с одного нажатия.','Choose a movement. One click starts the scene.'));
 }
 const cueOptions=[['','Выберите ситуацию','Choose a situation'],['sleepy','Сонливость','Feeling sleepy'],['sleep','Спит у сферы','Sleeping at the sphere'],['sphere-dive','Упал в сферу и вернулся','Dive into the sphere and return'],['signal-left','Сигнал слева','Signal from the left'],['signal-right','Сигнал справа','Signal from the right'],['signal-both','Сигналы с обеих сторон','Signals from both sides'],['attention','Флаг и сирена','Flag and beacon'],['incoming','Пришло сообщение','A message arrives'],['guard','Сработала защита','A guard intervened'],['stuck','Исполнитель застрял','An executor is stuck'],['provider-limit','Лимит провайдера','Provider limit'],['iteration-cap','Предел итераций','Iteration cap'],['connectionlost','Потеря связи','Connection lost'],['reconnected','Связь восстановлена','Connection restored'],['owner-question','Нужен ваш ответ','Your answer is needed'],['phase-debugging','Разбор ошибки','Investigating an error'],['complete','Работа принята','Work accepted'],['snowball-left','Снежок влево','Snowball left'],['snowball-right','Снежок вправо','Snowball right'],['snowball-up','Снежок вверх','Snowball up'],['snowball-down','Снежок вниз','Snowball down'],['snowball-catch','Поймать снежок','Catch a snowball']];
 function renderCueOptions(){const picker=$('cueSelect'),value=picker.value;picker.replaceChildren();for(const[id,ru,en]of cueOptions){const o=document.createElement('option');o.value=id;o.textContent=tr(ru,en);o.selected=value===id;picker.append(o);}picker.setAttribute('aria-label',tr('Демонстрация ситуации','Situation example'));}
 function renderSceneSelect(){
  const picker=$('sceneSelect');picker.replaceChildren();
  const order=['ship','props','body','work','conversation','flight','life'];
  for(const group of order){const list=scenes.filter(scene=>scene.group===group);if(!list.length)continue;
   const optgroup=document.createElement('optgroup');optgroup.label=groups[group]?.[lang==='en'?1:0]||group;
   for(const scene of list){const option=document.createElement('option');option.value=scene.id;option.textContent=sceneLabel(scene);option.selected=selected===scene.id;optgroup.append(option);}picker.append(optgroup);
  }
 }
 function renderScenes() {
  const filters = $('sceneCategories'), grid = $('sceneGrid');
  filters.replaceChildren(); grid.replaceChildren();
  for (const [id, pair] of Object.entries(groups)) {
   if (id !== 'all' && !scenes.some(scene => scene.group === id)) continue;
   const button = document.createElement('button');
   button.type = 'button'; button.dataset.sceneGroup = id;
   button.textContent = pair[lang === 'en' ? 1 : 0];
   button.setAttribute('aria-pressed', String(id === category));
   button.onclick = () => { category = id; renderScenes(); };
   filters.append(button);
  }
  for (const scene of scenes) {
   const button = document.createElement('button');
   button.type = 'button'; button.className = 'scene-button'; button.dataset.scene = scene.id;
   button.hidden = category !== 'all' && category !== scene.group;
   button.setAttribute('aria-pressed', String(selected === scene.id));
   const title = document.createElement('strong'), detail = document.createElement('small');
   title.textContent = sceneLabel(scene);
   const seconds = Number(scene.duration);
   detail.textContent = (groups[scene.group]?.[lang === 'en' ? 1 : 0] || '') +
    (Number.isFinite(seconds) ? ' · ' + seconds.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US') + tr(' с', 's') : '');
   if(['work','ship','props'].includes(scene.group)){const kind=/button|desk/.test(scene.id)?'console':/read|write/.test(scene.id)?'tablet':'hologram';const icon=document.createElement('span');icon.className='role-device-icon';icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 32 34" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">'+bodyGlyphs[kind]+'</svg>';button.append(icon);}
   button.append(title, detail);
   button.onclick = () => {
    if(playScene(scene.id))revealReaction('#roles-controls');
   };
   grid.append(button);
  }
  grid.dataset.empty = tr('Каталог движения пока недоступен. Обновите предпросмотр после загрузки движка.', 'The motion catalog is not available yet. Refresh the preview after the engine is loaded.');
 }
 function selectScene(id) {
  if (!sceneById(id)) return false;
  selected = id;
  $('sceneSelect').value=id;
  if (!sceneById(id).loopable) $('sceneLoop').checked = false;
  for (const button of document.querySelectorAll('button[data-scene]')) button.setAttribute('aria-pressed', String(button.dataset.scene === id));
  controls();
  if (!read().active) updateReadout(read());
  return true;
 }
 function configure() {
  adapter()?.configure?.({demo: true, ambient: $('ambient').checked && running(), character: $('characterMode').value});
 }
 function playScene(id = selected, fromShowcase = false, settings={}) {
  greeting?.cancel();
  const instance = adapter();
  if (!sceneById(id) || typeof instance?.play !== 'function' || !supportsMotion() || reduced.matches) return false;
  if (!fromShowcase) { showcase = false; showcasePool = null; nextShowcase = Infinity; }
  paused = false; lookUntil = -Infinity;
  selectScene(id);
  owl.talk?.(0);
  const playOptions={loop: !settings.once && !fromShowcase && $('sceneLoop').checked && sceneById(id).loopable,
   speed: Number($('sceneSpeed').value), intensity: Number($('sceneIntensity').value)};
  if(settings.cue)instance.playCue(settings.cue,playOptions);else instance.play(id,playOptions);
  configure(); sync(); updateReadout(read());
  return true;
 }
 function stop({resetMood = false} = {}) {
  greeting?.cancel();
  showcase = false; showcasePool = null; nextShowcase = Infinity; lookUntil = -Infinity;
  $('ambient').checked = false;
  $('speechDemo').checked = false;
  adapter()?.configure?.({demo: true, ambient: false, character: $('characterMode').value});
  adapter()?.stop?.();
  owl.talk?.(0);
  if (resetMood) { mood = 'calm'; owl.setEmotion('calm'); for (const button of document.querySelectorAll('button[data-mood]')) button.setAttribute('aria-pressed', String(button.dataset.mood === mood)); put('stateTitle', names.calm[lang === 'en' ? 1 : 0]); put('stateDetail', details.calm[lang === 'en' ? 1 : 0]); }
  controls(); updateReadout(read()); sync();
 }
 function updateReadout(state) {
  const activeScene = sceneById(state.id), selectedScene = sceneById(selected);
  const progress = Math.max(0, Math.min(1, Number(state.progress) || 0));
  const label = sceneLabel(activeScene) || (state.active ? tr('Возвращение к опоре', 'Returning home') : sceneLabel(selectedScene));
  put('sceneName', label || tr('Спокойный просмотр', 'Calm preview'));
  const phases = {extension: ['Раскрытие движения', 'Extending'], launch: ['Отрыв от опоры', 'Launching'], powered: ['Активное движение', 'Powered movement'], glide: ['Плавное движение', 'Gliding'], approach: ['Подход к опоре', 'Approaching'], contact: ['Касание опоры', 'Contact'], recover: ['Восстановление равновесия', 'Recovering'], idle: ['Готово к показу', 'Ready to play'], prepare: ['Подготовка', 'Preparing'], anticipation: ['Подготовка', 'Preparing'], enter: ['Начало', 'Entering'], action: ['Движение', 'Moving'], active: ['Движение', 'Moving'], sustain: ['Продолжение', 'Sustaining'], settle: ['Мягкое завершение', 'Settling'], return: ['Возвращение', 'Returning'], complete: ['Завершено', 'Complete'], hold: ['Удержание', 'Holding']};
  const phase = reduced.matches ? tr('Системное уменьшение движения', 'System reduced motion') : paused ? tr('Пауза — поза сохранена', 'Paused — pose held') :
   !visible || document.hidden ? tr('Показ вне экрана приостановлен', 'Offscreen preview paused') : phases[state.phase]?.[lang === 'en' ? 1 : 0] || (state.active ? tr('Сцена выполняется', 'Scene in progress') : tr('Готово к показу', 'Ready to play'));
  put('scenePhase', phase);
  put('scenePercent', Math.round(progress * 100) + '%');
  $('sceneProgress').value = progress;
  const debug = $('sceneReadout');
  debug.dataset.scene = state.id || ''; debug.dataset.active = String(state.active === true);
  debug.dataset.sequence = String(state.sequence ?? 0); debug.dataset.progress = progress.toFixed(3);
  debug.textContent = (state.id || 'IDLE') + ' · ' + (state.phase || 'idle') + ' · ' + progress.toFixed(2);
  for(const button of document.querySelectorAll('.body-action')){const active=state.active===true&&state.id===button.dataset.bodyScene;button.setAttribute('aria-pressed',String(active));}
  for (const button of document.querySelectorAll('button[data-scene]')) button.dataset.playing = String(state.active === true && state.id === button.dataset.scene);
  figure.dataset.inFlight = String(['takeoff', 'hover', 'glide-left', 'glide-right', 'land', 'land-from-above'].includes(state.id) && state.active === true);
 }
 function reactionFeedback(){put('moodResponse',(team?.hero?.nameEn||'Vabes')+' · '+names[mood][lang==='en'?1:0]);put('activityResponse',activeDemo?(team?.hero?.nameEn||'Vabes')+' · '+activeDemo[lang]:tr('Выберите карточку — герой покажет короткую сценку.','Choose a card to see your companion react.'));}
 function labels() {
  if (dead) return;
  document.documentElement.lang = lang;
  document.title = tr('Vabes · Лаборатория движения', 'Vabes · Motion laboratory');
  if (owl.getAttribute('lang') !== lang) owl.setAttribute('lang', lang);
  if (D?.decisions?.[0]?.id === 'DEMO') D = {...D, decisions: [{...D.decisions[0], what: tr('Какой образ вам нравится?', 'Which appearance do you prefer?')}]};
  const pairs = {
   atelier: ['ЛАБОРАТОРИЯ ДВИЖЕНИЯ', 'MOTION LABORATORY'], homeEyebrow: ['ДЕВЯТЬ ГЕРОЕВ · ОДНА КОМАНДА', 'NINE HEROES · ONE TEAM'],
   title: ['Характер в каждом движении.', 'Personality in every movement.'],
   intro: ['Выберите спутника, познакомьтесь с его характером и попробуйте небольшие сцены. Голосовое знакомство — только по вашему нажатию.', 'Choose a companion, meet its personality and try a short scene. Voice introductions start only when you click.'],
   stageMode: ['ЛАБОРАТОРИЯ · БЕЗ ЖИВЫХ ЗАДАНИЙ', 'LABORATORY · NO LIVE TASKS'], selectTitle: ['Выберите своего героя', 'Choose your character'],
   selectIntro: ['Девять характеров. Одна команда.', 'Nine personalities. One team.'],
   stageFoot: ['Без микрофона и живых задач. Голос — по нажатию, автопоказ — по вашему выбору.', 'No microphone or live tasks. Voice starts on click; showcase starts only when you choose it.'],
   raiseArms: ['Руки вверх','Arms up'],liftWeights: ['Гантели','Dumbbells'],boxNow: ['Бокс','Boxing'],
   stop: ['Завершить', 'Stop'], hop: ['Подпрыгнуть', 'Hop'], lookUp: ['Посмотреть вверх', 'Look up'],
   sceneSelectLabel: ['Движение','Movement'],sceneSelectHint: ['Выберите — герой сразу покажет.','Choose a scene to play it immediately.'],buttonsCalm:['Спокойно','Calmly'],buttonsRush:['В спешке','In a rush'],buttonsLazy:['Лениво','Lazily'],followLabel:['Следовать за мной','Follow me'],cueDemoTitle:['Демонстрация ситуаций','Situation examples'],cueDemoNote:['Это примеры реакций: реальные циклы не запускаются.','These are reaction examples. No live cycles are started.'],bodyCatalogueTitle: ['Все трюки — карточками','All tricks as cards'],
   bodyEyebrow: ['КАТАЛОГ ТРЮКОВ','TRICK CATALOGUE'],bodyTitle: ['Немного спорта. Много характера.','A little exercise. A lot of personality.'],bodyIntro: ['Руки выше головы, гантели, бокс и танцы. Нажмите на карточку — выбранный герой покажет трюк.','Arms up, dumbbells, boxing and dancing. Click a card and your companion will perform the trick.'],bodyWatch: ['К герою ↑','Watch your companion ↑'],
   scenesEyebrow: ['02 / ДЕЙСТВИЯ И РОЛИ', '02 / ACTIONS AND ROLES'], scenesTitle: ['Попробуйте разные роли.', 'Try different roles.'],
   scenesIntro: ['Планшет, пульт и голограмма: выберите роль, чтобы увидеть её в действии. Полный список движений — рядом с героем.', 'A tablet, a console and a hologram: choose a role to see it in action. The full movement picker stays beside your companion.'],
   speedLabel: ['Скорость', 'Speed'], intensityLabel: ['Сила движения', 'Intensity'], characterLabel: ['Характер', 'Personality'],
   characterCalm: ['Спокойный', 'Calm'], characterBalanced: ['Уравновешенный', 'Balanced'], characterPlayful: ['Игривый', 'Playful'],
   loopLabel: ['Повтор выбранной сцены', 'Loop the selected scene'], ambientLabel: ['Живой режим · иногда шалит сам', 'Lively mode · occasional antics'],
   speechLabel: ['Демонстрация речи — только жесты и клюв', 'Speech demonstration — gestures and beak only'],
   speechHint: ['Без голоса, записи и микрофона. Для разговорных сцен.', 'No voice, recording or microphone. For conversational scenes.'],
   sceneHint: ['Сцены не управляют приложением. Завершение мягко возвращает персонажа к опоре.', 'Scenes do not control the application. Stop returns the character gently to its anchor.'],
   statesEyebrow: ['БАЗОВОЕ СОСТОЯНИЕ', 'BASE MOOD'], statesTitle: ['Настроение между сценами', 'Mood between scenes'],
   demoTag: ['Демонстрационные состояния', 'Demonstration states'], activityEyebrow: ['МАЛЕНЬКИЕ ПОДСКАЗКИ', 'SMALL CLUES'],
   activityTitle: ['Чем занята сова', 'What the owl is doing'],
   activityIntro: ['В табло значки появляются по фактам. Здесь выберите пример для просмотра.', 'In the dashboard, icons follow observed events. Choose a demonstration here.'],
   neutral: ['Нет подтверждённой деятельности', 'No confirmed activity'],
   mainTeamTitle: ['Основной состав · 6', 'Main team · 6'], reserveTeamTitle: ['Adam и близнецы · 3', 'Adam and the twins · 3'],
   meetEyebrow: ['03 / ЗНАКОМСТВО', '03 / MEET YOUR COMPANION'], meetTitle: ['Познакомьтесь ближе.', 'Get to know your companion.'], meetIntro: ['Характер, голос и ваш выбор — всё о выбранном герое в одном месте.', 'Personality, voice and your choice — a closer look at your selected companion.'], meetLinkLabel: ['Познакомиться с', 'Meet'], teamEyebrow: ['01 / ВЫБОР ПЕРСОНАЖА', '01 / CHOOSE YOUR COMPANION'], style2d: ['2D · движение', '2D · motion'], style3d: ['3D · референс', '3D · reference'],
   referenceBadge: ['3D · РЕФЕРЕНС', '3D · REFERENCE'], referenceMaster: ['Основной вид', 'Master view'], referenceTurnaround: ['Четыре ракурса', 'Four views'],
   loreTitle: ['Немного характера', 'A little character'], greetingTitle: ['Знакомство', 'An introduction'], greetingReplay: ['Послушать приветствие', 'Play introduction'],
   greetingNote: ['Запись ElevenLabs из проекта. Звучит только по нажатию, одна реплика за раз. При смене облика голос героя сохраняется.', 'An ElevenLabs recording stored in the project. Click to hear one introduction at a time. A character keeps their voice across appearances.'],
   stageGreetingReplay: ['Послушать голос', 'Hear the voice'], greetingVolumeLabel: ['Громкость', 'Volume'],
   skillsNote: ['Любой герой может стать главным. Его имя сохранится при смене скина.', 'Any character can be your main companion. Their name stays the same when you change skins.'],
   moodWatch: ['Посмотреть реакцию ↑', 'See the reaction ↑'],activityWatch: ['Посмотреть реакцию ↑', 'See the reaction ↑'],
   footer: ['Девять героев · 2D-движение и статичные 3D-референсы · голос по нажатию, без живых заданий', 'Nine heroes · 2D motion and static 3D references · voice on click, no live tasks']
  };
  for (const [id, pair] of Object.entries(pairs)) put(id, pair[lang === 'en' ? 1 : 0]);
  put('language', lang === 'ru' ? 'EN' : 'RU');
  put('surface', document.body.classList.contains('light') ? tr('Тёмный фон', 'Dark surface') : tr('Светлый фон', 'Light surface'));
  put('stateTitle', names[mood]?.[lang === 'en' ? 1 : 0] || mood);
  put('stateDetail', details[mood]?.[lang === 'en' ? 1 : 0] || '');
  figure.dataset.theme = api.theme;
  figure.dataset.hover = String(hoverAppearance() && !globalThis.VabesThemeArt.capabilities(api.theme)?.feet);
  for (const button of document.querySelectorAll('button[data-mood]')) button.textContent = names[button.dataset.mood][lang === 'en' ? 1 : 0];
  for (const entry of [...VabesActivity.entries,...(globalThis.VabesPreviewInteractions?.entries||[])]) put('activity-' + entry.id, entry[lang]);
  stage.setAttribute('aria-label', tr('Просмотр выбранного образа', 'Selected appearance preview'));
  $('stateGroup').setAttribute('aria-label', tr('Состояния для просмотра', 'Preview states'));
  $('sceneCategories').setAttribute('aria-label', tr('Категории сцен', 'Scene categories'));
  $('sceneGrid').setAttribute('aria-label', tr('Сцены для просмотра', 'Preview scenes'));
  $('sceneProgress').setAttribute('aria-label', tr('Ход сцены', 'Scene progress'));
  $('sceneReadout').setAttribute('aria-label', tr('Состояние сцены', 'Scene state'));
  $('teamGrid').setAttribute('aria-label', tr('Девять персонажей', 'Nine characters'));
  $('styleGroup').setAttribute('aria-label', tr('Вид персонажа', 'Character style'));
  $('referenceGroup').setAttribute('aria-label', tr('Изображение референса', 'Reference image'));
  reactionFeedback();team?.setLanguage?.(lang); renderScenes(); renderSceneSelect(); renderCueOptions(); renderTeam(); renderBodyScenes(); controls(); updateReadout(read()); if (supportsMotion()) api.refresh(); sourceLabel();
  if (thoughtEntry) { $('previewThoughtText').textContent = thoughtEntry[lang]; $('previewThought').setAttribute('aria-label', tr('Пример: ', 'Demo: ') + thoughtEntry[lang]); }
 }
 function revealReaction(target){const back=$('demoReturn');back.href=target;back.hidden=false;put('demoReturn',tr('К карточкам ↓','Back to cards ↓'));const box=stage.getBoundingClientRect();if(box.bottom<40||box.top>innerHeight*.65)stage.scrollIntoView({behavior:reduced.matches?'auto':'smooth',block:'center'});}
 function setMood(next, sceneId = moodScenes[next], returnTarget = '#states-controls') {
  if (!supportsMotion() || !names[next]) return;
  stop();
  mood = next;
  owl.setEmotion(next === 'new-answer' ? 'happy' : next);
  for (const button of document.querySelectorAll('button[data-mood]')) button.setAttribute('aria-pressed', String(button.dataset.mood === mood));
  if(sceneId)revealReaction(returnTarget);
  if (sceneId && sceneById(sceneId) && !reduced.matches) playScene(sceneId);
  labels();
 }
 function chooseActivity(entry) {
  if (!supportsMotion()) return;
  activeDemo = entry;
  demoEvent++;
  if (entry.id === 'owner-decision') D = {lanes: [], decisions: [{id: 'DEMO', key: 'preview', since: demoEvent, what: tr('Какой образ вам нравится?', 'Which appearance do you prefer?'), kind: 'SCOPE', requiresOwner: true}], attentionPolicy: {mode: 'manual'}};
  else if (entry.id === 'waiting') D = {lanes: [{n: 1, state: 'provider-limit'}]};
  else D = {lanes: [{n: 1, state: 'working', activity: entry.id, task: {id: 'preview-' + demoEvent, t: demoEvent}}]};
  for (const button of document.querySelectorAll('.activity-card')) button.setAttribute('aria-pressed', String(button.dataset.activity === entry.id));
  api.refresh(); sourceLabel();
  setMood(entry.id === 'owner-decision' ? 'attention' : entry.id === 'waiting' ? 'thinking' : 'working',activityScenes[entry.id],'#activity-controls');
  showThought(entry);
 }
 function interactionIcon(entry){const icon=document.createElement('span'),atlas=globalThis.VabesInteractionIcons;icon.className='interaction-icon';icon.setAttribute('aria-hidden','true');icon.style.backgroundImage='url("'+atlas.atlas+'")';icon.style.backgroundPosition=(entry.index%5*25)+'% '+(Math.floor(entry.index/5)*100)+'%';return icon;}
 function chooseInteraction(entry){if(!supportsMotion())return;activeDemo=entry;D={lanes:[],decisions:[]};api.updateActivity(D);for(const b of document.querySelectorAll('.activity-card'))b.setAttribute('aria-pressed',String(b.dataset.activity===entry.id));setMood(entry.mood,entry.scene,'#activity-controls');showThought(entry);}
 for (const entry of [...VabesActivity.entries,...(globalThis.VabesPreviewInteractions?.entries||[])]) {
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'activity-card'; button.dataset.activity = entry.id; button.setAttribute('aria-pressed', 'false');
  const img = entry.demo ? null : document.createElement('img');
  if(img){img.src = '/mascot/icons/' + entry.id + '-96.webp'; img.srcset = img.src + ' 1x, /mascot/icons/' + entry.id + '-192.webp 2x';
  img.alt = ''; img.width = 57; img.height = 57; img.onerror = () => { img.hidden = true; };}
  const caption = document.createElement('span'); caption.id = 'activity-' + entry.id; caption.textContent = entry.ru;
  button.append(entry.demo?interactionIcon(entry):img, caption); button.dataset.demo=String(entry.demo===true);button.addEventListener('click', () => entry.demo?chooseInteraction(entry):chooseActivity(entry)); $('activityGrid').append(button);
 }
 for (const button of document.querySelectorAll('button[data-mood]')) button.addEventListener('click', () => setMood(button.dataset.mood));
 $('neutral').onclick = () => {
  activeDemo=null;setMood('calm',null);clearThought(); D = {lanes: [], decisions: []}; api.updateActivity(D);
  for (const button of document.querySelectorAll('.activity-card')) button.setAttribute('aria-pressed', 'false');
  sourceLabel();
 };
 for (const button of document.querySelectorAll('button[data-style]')) button.onclick = () => { if (dead || !team || team.style === button.dataset.style) return; resetTeamPlayback(); team.setStyle(button.dataset.style); };
 for (const button of document.querySelectorAll('[data-reference-view]')) button.onclick = () => { referenceKind = button.dataset.referenceView; updateReference(); };
 $('previewThoughtImage').onerror = () => { $('previewThoughtImage').hidden = true; };
 $('surface').onclick = () => { document.body.classList.toggle('light'); $('surface').setAttribute('aria-pressed', String(document.body.classList.contains('light'))); labels(); };
 $('language').onclick = () => { greeting?.cancel(); lang = lang === 'ru' ? 'en' : 'ru'; labels(); };
 $('greetingReplay').onclick = event => greeting?.speak(event);
 $('stageGreetingReplay').onclick = event => greeting?.speak(event);
 $('greetingVolume').oninput = event => {
  greetingVolume = Math.max(0, Math.min(1, Number(event.target.value) / 100));
  greeting?.setVolume(greetingVolume);
  $('greetingVolumeValue').textContent = Math.round(greetingVolume * 100) + '%';
  try { localStorage.setItem(voiceKey, JSON.stringify({volume: greetingVolume})); } catch {}
 };
 $('greetingMute').onclick = () => greeting?.setMuted(!greeting.read().muted);
 $('sceneSelect').onchange=()=>playScene($('sceneSelect').value);
 $('buttonsCalm').onclick=()=>playScene('ship-buttons-calm');$('buttonsRush').onclick=()=>playScene('ship-buttons-rush');$('buttonsLazy').onclick=()=>playScene('ship-buttons-lazy');
 $('cueSelect').onchange=()=>{const cue=$('cueSelect').value,id=motion.cues?.[cue];if(id&&playScene(id,false,{cue}))revealReaction('#cue-demo');};
 $('playOnce').onclick = () => playScene();
 $('stop').onclick = () => { paused = false; stop({resetMood: true}); };
 $('hop').onclick = () => playScene('hop');
 $('raiseArms').onclick=()=>playScene('arms-up');
 $('liftWeights').onclick=()=>playScene('dumbbell-press');
 $('boxNow').onclick=()=>playScene('boxing-combo');
 $('lookUp').onclick = () => {
  if (supportsMotion() && !paused && !reduced.matches) {
   stop(); lookUntil = performance.now() + 2000;
   owl.extPointer = {x: 0, y: -.85, at: performance.now()};
  }
 };
 $('sceneSpeed').oninput = controls;
 $('sceneIntensity').oninput = controls;
 $('sceneLoop').onchange = controls;
 $('characterMode').onchange = configure;
 $('ambient').onchange = configure;
 $('speechDemo').onchange = () => {
  if ($('speechDemo').checked && !['speaking', 'explaining-left', 'explaining-right', 'gentle-mentor'].includes(read().id)) playScene('speaking');
  if (!$('speechDemo').checked) owl.talk?.(0);
 };
 $('showcase').onclick = () => {
  if (showcase) { stop(); return; }
  if (!supportsMotion() || reduced.matches || !scenes.length) return;
  showcase = true; showcasePool = scenes.filter(scene=>['ship','props'].includes(scene.group)).map(scene=>scene.id); $('sceneLoop').checked = false; nextShowcase = Infinity;
  playScene(showcasePool.includes(selected)?selected:showcasePool[0], true); controls();
 };
 $('bodyShowcase').onclick=()=>{
  if(showcase&&showcasePool){stop();return;}
  if(!supportsMotion()||reduced.matches)return;
  showcasePool=scenes.filter(scene=>['body','ship','props'].includes(scene.group)&&scene.id!=='menu-patrol').map(scene=>scene.id);if(!showcasePool.length)return;
  showcase=true;$('sceneLoop').checked=false;nextShowcase=Infinity;
  playScene(showcasePool[0],true);revealReaction('#body-lab');controls();
 };
 function suppressNativeFrame() {
  cancelAnimationFrame(owl.raf); owl.raf = 0; owl.moving = false;
  if (owl.getAttribute('motion') !== 'off') owl.setAttribute('motion', 'off');
 }
 function tick(time) {
  frame = 0;
  if (!running()) { sync(); return; }
  if (time - lastDraw >= 1000 / 30) {
   const dt = Math.min(.05, (time - lastTime) / 1000) || 1 / 30;
   lastTime = time; lastDraw = time; labTime += dt;
   if (time < lookUntil) owl.extPointer = {x: 0, y: -.85, at: time};
   const before = read();
   const demoSpeech = $('speechDemo').checked && before.active && ['speaking', 'explaining-left', 'explaining-right', 'gentle-mentor'].includes(before.id);
   const greetingSpeech = greeting?.read().active === true;
   owl.talk?.((demoSpeech || greetingSpeech) ? Math.max(0, Math.sin(labTime * 6.5)) * .36 + Math.max(0, Math.sin(labTime * 13.1)) * .09 : 0);
   owl.draw(time / 1000, dt, true); hasDrawn = true; frames++;
   stage.dataset.labFrames = String(frames);
   const state = read(); updateReadout(state);if(follow?.enabled)traveller?.reset();else traveller?.step(state,true);
   if (showcase) {
    if (state.active) nextShowcase = Infinity;
    else if (nextShowcase === Infinity) nextShowcase = labTime + 1.4;
    else if (labTime >= nextShowcase) {
     const pool=showcasePool||scenes.map(scene=>scene.id);
     const next=(Math.max(0,pool.indexOf(selected))+1)%pool.length;
     playScene(pool[next], true); nextShowcase = Infinity;
    }
   }
  }
  if (!frame && running()) frame = requestAnimationFrame(tick);
 }
 function sync() {
  if (dead) return;
  follow?.setPaused?.(paused);
  if(reduced.matches||!supportsMotion())traveller?.reset();
  cancelAnimationFrame(frame); frame = 0; suppressNativeFrame(); configure();
  stage.dataset.labRunning = String(running());
  if (running()) {
   lastTime = performance.now(); lastDraw = lastTime; frame = requestAnimationFrame(tick);
  } else {
   owl.talk?.(0);
   if (supportsMotion() && (reduced.matches || !hasDrawn)) { owl.draw(performance.now() / 1000, .016, false); hasDrawn = true; }
  }
  controls(); updateReadout(read());
 }
 $('pause').onclick = () => { greeting?.cancel(); paused = !paused; sync(); };
 const onBlur = () => greeting?.cancel();
 const onGreetingVisibility = () => { if (document.hidden) greeting?.cancel(); };
 globalThis.addEventListener('blur', onBlur);
 document.addEventListener('visibilitychange', onGreetingVisibility);
 document.addEventListener('visibilitychange', sync);
 reduced.addEventListener('change', sync);
 const onEmotion = () => { if (!dead) queueMicrotask(sync); };
 const onTheme = () => { if (dead) return; lookUntil = -Infinity; labels(); queueMicrotask(sync); };
 owl.addEventListener('vabes-emotion', onEmotion);
 document.addEventListener('vabes-mascot-theme', onTheme);
 const intersection = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting === true; sync(); }, {threshold: .01});
 intersection.observe(stage);
 clearTimeout(owl.idleTimer); owl.idleTimer = 0; owl.idle = null;
 owl.setAttribute('sound', 'off');
 adapter()?.configure?.({demo: true, ambient: false, character: 'balanced'});
 unsubscribeTeam = team?.subscribe?.(onTeamChange);
 globalThis.addEventListener('pagehide', () => {
  dead = true;follow?.destroy();traveller?.destroy(); greeting?.destroy(); clearThought(); unsubscribeTeam?.(); cancelAnimationFrame(frame); suppressNativeFrame(); clearTimeout(owl.idleTimer);
  intersection.disconnect(); owl.talk?.(0); attachedAdapter?.configure?.({demo: true, ambient: false, character: $('characterMode').value}); attachedAdapter?.stop?.();
  document.removeEventListener('visibilitychange', sync); document.removeEventListener('visibilitychange', onGreetingVisibility); globalThis.removeEventListener('blur', onBlur); reduced.removeEventListener('change', sync);
  owl.removeEventListener('vabes-emotion', onEmotion); document.removeEventListener('vabes-mascot-theme', onTheme);
  team?.destroy?.();
 }, {once: true});
 follow=globalThis.VabesCompanionFollow?.mount({owl,getLanguage:()=>lang,getSupported:supportsMotion,wake:()=>sync()})||null;
 const onFollowChange=()=>{if(follow?.enabled){traveller?.reset();if(read().id==='menu-patrol')stop();}sync();};document.addEventListener('vabes-companion-follow-change',onFollowChange);globalThis.addEventListener('pagehide',()=>document.removeEventListener('vabes-companion-follow-change',onFollowChange),{once:true});
 const requestedFamily = new URLSearchParams(location.search).get('family');
 if (requestedFamily) showFamily(requestedFamily);
 labels(); sync();
})();
