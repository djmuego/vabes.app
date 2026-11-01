/* Explicit synthetic examples, with finite leases and no animation-frame loop. */
let mounted = null;
const positions = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];
const examples = {
 en: ['A small website', 'A team service', 'A mobile tracker', 'A clear report', 'A booking flow'],
 ru: ['Небольшой сайт', 'Сервис для команды', 'Мобильный трекер', 'Понятный отчёт', 'Удобная запись']
};

export function mountDemoIdeas() {
 if (mounted) return mounted;
 const fields = [...document.querySelectorAll('[data-idea-field]')];
 if (!fields.length) return () => {};
 const product = document.getElementById('product');
 const localPause = document.getElementById('demo-motion');
 const reduce = matchMedia('(prefers-reduced-motion: reduce)');
 const labels = examples[document.documentElement.lang === 'ru' ? 'ru' : 'en'];
 const states = new Map(fields.map((field, index) => [field, {
  visible: false, timer: 0, expiry: 0, until: 0, chip: null, next: index, slot: index % positions.length
 }]));
 let dead = false;
 function allowed(field, state) {
  return !dead && state.visible && !document.hidden && !reduce.matches &&
   document.documentElement.dataset.motion !== 'off' &&
   localPause?.getAttribute('aria-pressed') !== 'true' &&
   (!product?.contains(field) || product.dataset.animating !== 'false');
 }
 function clear(field, state) {
  clearTimeout(state.timer);
  clearTimeout(state.expiry);
  state.timer = 0;
  state.expiry = 0;
  state.until = 0;
  state.chip?.remove();
  state.chip = null;
  field.dataset.ideaActive = 'false';
  delete field.dataset.ideaPosition;
  delete field.dataset.ideaExpiresAt;
 }
 function schedule(field, state, delay = 2600 + Math.random() * 1800) {
  if (!allowed(field, state) || state.timer || state.chip) return;
  state.timer = setTimeout(() => {
   state.timer = 0;
   if (allowed(field, state)) show(field, state);
  }, delay);
 }
 function expire(field, state) {
  state.expiry = 0;
  const remaining = state.until - performance.now();
  if (remaining > 0 && allowed(field, state)) {
   state.expiry = setTimeout(() => expire(field, state), remaining);
   return;
  }
  clear(field, state);
  schedule(field, state);
 }
 function show(field, state) {
  if (!allowed(field, state) || state.chip) return;
  const chip = document.createElement('span');
  chip.className = 'idea-chip';
  chip.textContent = labels[state.next++ % labels.length];
  chip.setAttribute('aria-hidden', 'true');
  state.chip = chip;
  state.until = performance.now() + 3000 + Math.random() * 400;
  field.dataset.ideaPosition = positions[state.slot++ % positions.length];
  field.dataset.ideaActive = 'true';
  field.dataset.ideaExpiresAt = String(Math.round(state.until));
  field.append(chip);
  state.expiry = setTimeout(() => expire(field, state), state.until - performance.now());
 }
 function sync() {
  if (dead) return;
  for (const [field, state] of states) {
   if (!allowed(field, state)) clear(field, state);
   else schedule(field, state);
  }
 }
 const intersection = new IntersectionObserver(entries => {
  for (const entry of entries) {
   const state = states.get(entry.target);
   if (state) state.visible = entry.isIntersecting && entry.intersectionRatio >= .1;
  }
  sync();
 }, {threshold: .1});
 for (const field of fields) {
  field.dataset.ideaActive = 'false';
  intersection.observe(field);
 }
 const attributes = new MutationObserver(sync);
 attributes.observe(document.documentElement, {attributes: true, attributeFilter: ['data-motion']});
 if (product) attributes.observe(product, {attributes: true, attributeFilter: ['data-animating']});
 if (localPause) attributes.observe(localPause, {attributes: true, attributeFilter: ['aria-pressed']});
 const afterClick = () => queueMicrotask(sync);
 localPause?.addEventListener('click', afterClick);
 document.addEventListener('visibilitychange', sync);
 document.addEventListener('vabes-site-motion', sync);
 reduce.addEventListener('change', sync);
 function destroy() {
  if (dead) return;
  dead = true;
  intersection.disconnect();
  attributes.disconnect();
  for (const [field, state] of states) clear(field, state);
  localPause?.removeEventListener('click', afterClick);
  document.removeEventListener('visibilitychange', sync);
  document.removeEventListener('vabes-site-motion', sync);
  reduce.removeEventListener('change', sync);
  removeEventListener('pagehide', destroy);
  mounted = null;
 }
 addEventListener('pagehide', destroy, {once: true});
 mounted = destroy;
 return destroy;
}

