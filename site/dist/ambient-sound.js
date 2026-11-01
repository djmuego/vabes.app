/* Visitor-enabled, session-only bird cues from the finished v6 notification bank. */
const mounted = new WeakMap();
const clips = ['/assets/ambience/owl-event.wav', '/assets/ambience/owl-attention.wav'];

export function mountAmbientSound() {
 const button = document.getElementById('demo-sound');
 const product = document.getElementById('product');
 if (!button || !product) return () => {};
 if (mounted.has(button)) return mounted.get(button);
 const ru = document.documentElement.lang === 'ru';
 const text = (en, value) => ru ? value : en;
 const reduce = matchMedia('(prefers-reduced-motion: reduce)');
 const localPause = document.getElementById('demo-motion');
 const label = button.querySelector('[data-demo-sound-label],span:not([aria-hidden="true"])');
 let enabled = false, failed = false, dead = false, visible = false;
 let current = null, nextTimer = 0, stopTimer = 0, revision = 0, index = 0;

 function motionAllowed() {
  const doc = document.documentElement;
  return !document.hidden && !reduce.matches && doc.dataset.motion !== 'off' &&
   doc.dataset.muted !== 'true' && doc.dataset.sound !== 'off' &&
   product.dataset.muted !== 'true' && product.dataset.animating !== 'false' &&
   localPause?.getAttribute('aria-pressed') !== 'true';
 }
 const eligible = () => !dead && enabled && !failed && visible && motionAllowed();
 function updateButton() {
  const value = failed ? text('Sound unavailable', 'Звук недоступен') :
   enabled ? text('Sound on', 'Звук включён') : text('Quiet bird sounds', 'Тихие звуки птиц');
  if (label) label.textContent = value;
  else button.textContent = value;
  button.setAttribute('aria-label', failed ? value :
   enabled ? text('Turn off bird sounds', 'Выключить звуки птиц') : text('Enable quiet bird sounds', 'Включить тихие звуки птиц'));
  button.setAttribute('aria-pressed', String(enabled));
  button.disabled = failed;
  button.dataset.soundState = failed ? 'unavailable' : !enabled ? 'off' : eligible() ? 'on' : 'paused';
  button.title = value;
 }
 function cancelPending() {
  clearTimeout(nextTimer);
  nextTimer = 0;
 }
 function stopCurrent() {
  clearTimeout(stopTimer);
  stopTimer = 0;
  revision++;
  const audio = current;
  current = null;
  if (audio) {
   audio.onended = null;
   audio.onerror = null;
   audio.pause();
   audio.removeAttribute('src');
   audio.load();
  }
  delete button.dataset.soundPlaying;
 }
 function fail() {
  if (dead) return;
  failed = true;
  enabled = false;
  cancelPending();
  stopCurrent();
  updateButton();
 }
 function schedule() {
  if (!eligible() || nextTimer || current) return;
  // A full fresh interval follows a resumed gate; missed cues never accumulate.
  nextTimer = setTimeout(() => {
   nextTimer = 0;
   if (eligible()) playOne();
  }, 20000 + Math.random() * 8000);
 }
 function finish(audio, token) {
  if (current !== audio || token !== revision) return;
  stopCurrent();
  schedule();
 }
 function playOne() {
  if (!eligible() || current) return;
  cancelPending();
  const audio = new Audio(clips[index++ % clips.length]);
  const token = ++revision;
  current = audio;
  audio.preload = 'none';
  audio.loop = false;
  audio.volume = .032;
  button.dataset.soundPlaying = 'true';
  audio.onended = () => finish(audio, token);
  audio.onerror = () => { if (current === audio && token === revision) fail(); };
  // The natural files are shorter; this independent cap also bounds a slow stream.
  stopTimer = setTimeout(() => finish(audio, token), 1400);
  try {
   const attempt = audio.play();
   Promise.resolve(attempt).then(() => {
    if (current !== audio || token !== revision || !eligible()) {
     audio.pause();
     if (current === audio) stopCurrent();
    }
   }).catch(() => {
    if (current === audio && token === revision) fail();
   });
  } catch { fail(); }
 }
 function sync() {
  if (dead) return;
  if (!eligible()) {
   cancelPending();
   stopCurrent();
  } else schedule();
  updateButton();
 }
 function onClick(event) {
  // Scripted clicks cannot opt a visitor into audio.
  if (!event.isTrusted || dead || failed) return;
  enabled = !enabled;
  cancelPending();
  stopCurrent();
  updateButton();
  if (eligible()) playOne();
 }
 const intersection = new IntersectionObserver(entries => {
  visible = entries[0]?.isIntersecting === true && entries[0].intersectionRatio >= .1;
  sync();
 }, {threshold: .1});
 intersection.observe(product);
 const attributes = new MutationObserver(sync);
 attributes.observe(document.documentElement, {attributes: true, attributeFilter: ['data-motion', 'data-muted', 'data-sound']});
 attributes.observe(product, {attributes: true, attributeFilter: ['data-animating', 'data-muted']});
 if (localPause) attributes.observe(localPause, {attributes: true, attributeFilter: ['aria-pressed']});
 button.addEventListener('click', onClick);
 document.addEventListener('visibilitychange', sync);
 document.addEventListener('vabes-site-motion', sync);
 document.addEventListener('vabes-site-mute', sync);
 reduce.addEventListener('change', sync);
 function destroy() {
  if (dead) return;
  dead = true;
  enabled = false;
  cancelPending();
  stopCurrent();
  intersection.disconnect();
  attributes.disconnect();
  button.removeEventListener('click', onClick);
  document.removeEventListener('visibilitychange', sync);
  document.removeEventListener('vabes-site-motion', sync);
  document.removeEventListener('vabes-site-mute', sync);
  reduce.removeEventListener('change', sync);
  removeEventListener('pagehide', destroy);
  mounted.delete(button);
  updateButton();
 }
 addEventListener('pagehide', destroy, {once: true});
 mounted.set(button, destroy);
 updateButton();
 return destroy;
}

