/* Vabes site v2 — interaction layer. No network calls, no analytics, no microphone. Speech only after a click. */
(() => {
  'use strict';
  const doc = document, root = doc.documentElement, html = root;
  const lang = html.lang === 'ru' ? 'ru' : 'en';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (s, el = doc) => el.querySelector(s), $$ = (s, el = doc) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  html.classList.remove('no-js');

  /* ——— Theme, language, menu, nav ——— */
  $('[data-theme-toggle]')?.addEventListener('click', () => {
    const next = html.dataset.theme === 'light' ? 'dark' : 'light';
    html.dataset.theme = next; store.set('vabes.site.theme', next);
    $('meta[name=theme-color]')?.setAttribute('content', next === 'light' ? '#f6f4ef' : '#0b0c0f');
  });
  $$('[data-locale]').forEach(a => a.addEventListener('click', () => store.set('vabes.site.language', a.dataset.locale)));
  const burger = $('[data-menu]'), links = $('#nav-links');
  burger?.addEventListener('click', () => { const open = burger.getAttribute('aria-expanded') !== 'true'; burger.setAttribute('aria-expanded', String(open)); links.classList.toggle('is-open', open); });
  links?.addEventListener('click', e => { if (e.target.closest('a')) { burger?.setAttribute('aria-expanded', 'false'); links.classList.remove('is-open'); } });
  const nav = $('[data-nav]');
  const onScroll = () => nav?.classList.toggle('is-scrolled', scrollY > 12);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ——— Reveal on scroll ——— */
  const io = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
  $$('.reveal').forEach(el => io.observe(el));

  /* ——— Card glow follows the pointer ——— */
  doc.addEventListener('pointermove', e => {
    const card = e.target.closest?.('.bento-card,.card,.content-card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', (e.clientX - r.left) + 'px'); card.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });

  /* ——— Pointer for gaze ——— */
  const pointer = { x: 0, y: 0, at: -1e9 };
  doc.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = performance.now(); }, { passive: true });

  /* ——— Speech: Web Speech API, only after a click ——— */
  const LINES = {
    sofa: { ru: 'Привет! Я Софа. Я держу ваши проекты и AI-агентов на одном экране, слежу за лимитами и зову вас, только когда нужно ваше решение.', en: 'Hi! I’m Sofa. I keep your projects and AI agents in one view, watch the limits, and call you only when a decision is yours.', pitch: 1.18, rate: 1.02 },
    cybra: { ru: 'Я Кибра. Если агент пошёл по кругу — остановлю его после текущей итерации. Квота останется целой.', en: 'I’m Cybra. If an agent starts going in circles, I stop it after the current iteration. Your quota stays safe.', pitch: .92, rate: 1.04 },
    perla: { ru: 'Я Перла. Утром покажу, что сделано, что остановлено и что ждёт вашего ответа.', en: 'I’m Perla. In the morning I’ll show what’s done, what stopped and what is waiting for your answer.', pitch: 1.32, rate: 1 }
  };
  const synth = 'speechSynthesis' in globalThis ? speechSynthesis : null;
  const pickVoice = () => {
    if (!synth) return null;
    const voices = synth.getVoices(), want = lang === 'ru' ? 'ru' : 'en';
    const list = voices.filter(v => v.lang?.toLowerCase().startsWith(want));
    const fem = lang === 'ru' ? /milena|irina|svetlana|dariya|alena|ekaterina|google русский|female|жен/i : /samantha|aria|jenny|zira|ava|allison|susan|google us english|female/i;
    return list.find(v => fem.test(v.name)) || list.find(v => /google|microsoft|natural/i.test(v.name)) || list[0] || null;
  };
  synth?.getVoices();
  let speaking = null;
  function speak(id, owl, bubble, textEl) {
    const line = LINES[id] || LINES.sofa, text = line[lang];
    if (speaking) speaking.stop();
    let i = 0, timer = 0, hideTimer = 0, done = false;
    bubble.hidden = false; bubble.classList.remove('is-done'); textEl.textContent = '';
    const type = () => { textEl.textContent = text.slice(0, ++i); if (i < text.length) timer = setTimeout(type, text[i - 1] === ',' || text[i - 1] === '.' ? 140 : 26); else finish(); };
    const finish = () => { if (done) return; done = true; bubble.classList.add('is-done'); if (!synth?.speaking && (!audio || audio.paused || audio.ended)) owl?.talk(false); hideTimer = setTimeout(() => { bubble.hidden = true; }, 6500); };
    owl?.talk(true); owl?.gesture('auto');
    const recorded = (globalThis.VabesSiteVoices || []).includes(`${id}-${lang}`);
    let audio = null;
    if (recorded) {
      synth?.cancel();
      audio = new Audio(`/assets/voice/${id}-${lang}.mp3`); audio.volume = .85;
      audio.onended = audio.onerror = () => owl?.talk(false);
      audio.play().catch(() => owl?.talk(false));
    } else if (synth && lang === 'en') {
      /* Browser TTS only for English; Russian browser voices sound robotic — text only until the ElevenLabs file exists. */
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang === 'ru' ? 'ru-RU' : 'en-US'; u.voice = pickVoice(); u.pitch = line.pitch; u.rate = line.rate;
      u.onend = u.onerror = () => owl?.talk(false);
      synth.speak(u);
    }
    type();
    speaking = { stop() { clearTimeout(timer); clearTimeout(hideTimer); synth?.cancel(); if (audio) { audio.pause(); audio.src = ''; } owl?.talk(false); bubble.hidden = true; } };
    return speaking;
  }

  /* ——— Owl engine (vector rigs shared with the app) ——— */
  const ART = globalThis.VabesSiteOwls || {};
  const owls = new Set(); let serial = 0;
  class Owl {
    constructor(host) {
      this.host = host; this.kind = host.dataset.owl; this.id = host.dataset.owlId || ({ natural: 'sofa', robot: 'cybra', hologram: 'perla' })[this.kind];
      this.static = host.hasAttribute('data-owl-static');
      this.look = Number(host.dataset.look || 0);
      const p = 'o' + (++serial) + this.kind[0];
      const src = (ART[this.kind] || '').replace(/id="([^"]+)"/g, (_, x) => `id="${p}-${x}"`).replace(/url\(#([^)]+)\)/g, (_, x) => `url(#${p}-${x})`).replace(/href="#([^"]+)"/g, (_, x) => `href="#${p}-${x}"`);
      host.insertAdjacentHTML('afterbegin', src);
      this.svg = host.querySelector('svg'); if (!this.svg) return;
      this.svg.classList.add('owl-svg'); this.svg.setAttribute('aria-hidden', 'true'); this.svg.removeAttribute('width'); this.svg.removeAttribute('height');
      const q = s => this.svg.querySelector(s), qa = s => [...this.svg.querySelectorAll(s)];
      if (this.kind === 'natural') {
        this.head = q(`#${p}-head`); this.wings = [q(`#${p}-left-wing`), q(`#${p}-right-wing`)]; this.pupils = [q(`#${p}-pupils`)]; this.lids = [q(`#${p}-lids`)]; this.mouth = q(`#${p}-mouth`); this.glow = q(`#${p}-eye-glow`);
      } else {
        this.head = q('[data-part=head-lift]') || q('[data-part=head]'); this.wings = [q('[data-part=wing-left]'), q('[data-part=wing-right]')]; this.pupils = qa('[data-part=gaze-left],[data-part=gaze-right]'); this.lids = qa('[data-part=lid-left],[data-part=lid-right]'); this.mouth = q('[data-part=mouth]'); this.glow = q('[data-part=core-halo]') || q('[data-part=anchor-light]');
      }
      this.hover = this.kind === 'hologram';
      this.s = { gx: 0, gy: 0, tilt: 0, wingL: 0, wingR: 0, blink: 0, y: 0, talk: 0 };
      this.nextBlink = 1 + Math.random() * 3; this.nextIdle = 3 + Math.random() * 5; this.g = null; this.talking = false; this.target = null; this.seed = Math.random() * 10;
      this.visible = true;
      host.owl = this; if (!host.hasAttribute('data-owl-still')) owls.add(this);
    }
    pivots() {
      if (this.pv) return this.pv;
      try {
        const b = e => e?.getBBox?.(); const hb = b(this.head);
        if (!hb || !hb.width) return null;
        const wl = b(this.wings[0]), wr = b(this.wings[1]);
        this.pv = { head: [hb.x + hb.width / 2, hb.y + hb.height * .92], wl: wl && wl.width ? [wl.x + wl.width * .88, wl.y + wl.height * .12] : null, wr: wr && wr.width ? [wr.x + wr.width * .12, wr.y + wr.height * .12] : null, mouth: b(this.mouth) };
        return this.pv;
      } catch { return null; }
    }
    gesture(kind = 'auto') {
      if (reduced.matches) return;
      if (kind === 'auto') kind = this.kind === 'robot' ? 'nod' : this.kind === 'hologram' ? 'flutter' : 'wave';
      this.g = { kind, t0: performance.now() / 1000, dur: kind === 'nod' ? 1.1 : kind === 'tilt' ? 1.4 : 1.5 };
    }
    talk(on) { this.talking = on; }
    lookAt(x, y) { this.target = x == null ? null : { x, y }; }
    frame(t, dt) {
      const pv = this.pivots(); if (!pv) return;
      const s = this.s, r = this.host.getBoundingClientRect();
      // Gaze target: pointer (recent) > explicit target > section direction.
      let tx = this.look, ty = .1;
      if (this.target) { tx = this.target.x; ty = this.target.y; }
      else if (performance.now() - pointer.at < 4000 && r.width) { tx = Math.tanh((pointer.x - r.left - r.width / 2) / Math.max(160, r.width * 1.4)); ty = Math.tanh((pointer.y - r.top - r.height * .38) / Math.max(160, r.height * 1.3)); }
      const k = 1 - Math.exp(-dt * 6);
      s.gx = lerp(s.gx, tx, k); s.gy = lerp(s.gy, ty, k);
      // Blink
      if (t > this.nextBlink) { this.blinkAt = t; this.nextBlink = t + 2.6 + Math.random() * 4; if (Math.random() < .15) this.nextBlink = t + .28; }
      s.blink = this.blinkAt ? Math.max(0, 1 - Math.abs(t - this.blinkAt - .08) / .08) : 0;
      // Idle micro-gestures
      if (!this.static && t > this.nextIdle && !this.g) { this.nextIdle = t + 6 + Math.random() * 7; this.gesture(Math.random() < .55 ? 'tilt' : 'auto'); }
      let tilt = s.gx * 6 + Math.sin(t * .7 + this.seed) * 1.2, wl = 0, wr = 0, hop = 0, nod = 0;
      if (this.g) {
        const p = (t - this.g.t0) / this.g.dur;
        if (p >= 1) this.g = null;
        else {
          const env = Math.sin(Math.PI * p);
          if (this.g.kind === 'wave') { wr = -env * (28 + 10 * Math.sin(p * Math.PI * 6)); tilt += env * 5; }
          if (this.g.kind === 'flutter') { const f = env * (14 + 8 * Math.sin(p * Math.PI * 10)); wl = f; wr = -f; hop = env * 5; }
          if (this.g.kind === 'nod') { nod = Math.sin(p * Math.PI * 2) * 7 * env; }
          if (this.g.kind === 'tilt') { tilt += env * (this.seed > 5 ? 11 : -11); }
        }
      }
      if (this.talking) { tilt += Math.sin(t * 9) * 1.4; }
      s.tilt = lerp(s.tilt, tilt, 1 - Math.exp(-dt * 10)); s.wingL = lerp(s.wingL, wl, 1 - Math.exp(-dt * 14)); s.wingR = lerp(s.wingR, wr, 1 - Math.exp(-dt * 14));
      s.talk = this.talking ? (Math.sin(t * 16) * .5 + .5) : lerp(s.talk, 0, k);
      // Apply
      const [hx, hy] = pv.head;
      this.head?.setAttribute('transform', `rotate(${(s.tilt + nod).toFixed(2)} ${hx} ${hy}) translate(${(s.gx * 3).toFixed(2)} ${(s.gy * 2 + nod * .3).toFixed(2)})`);
      const px = s.gx * (this.kind === 'natural' ? 5 : 7), py = s.gy * (this.kind === 'natural' ? 4 : 6);
      this.pupils.forEach(e => e?.setAttribute('transform', `translate(${px.toFixed(2)} ${py.toFixed(2)})`));
      this.lids.forEach(e => e?.setAttribute('opacity', s.blink.toFixed(2)));
      if (this.mouth) { this.mouth.setAttribute('opacity', (s.talk > .05 ? .35 + s.talk * .65 : 0).toFixed(2)); }
      if (pv.wl && this.wings[0]) this.wings[0].setAttribute('transform', `rotate(${(s.wingL).toFixed(2)} ${pv.wl[0]} ${pv.wl[1]})`);
      if (pv.wr && this.wings[1]) this.wings[1].setAttribute('transform', `rotate(${(s.wingR).toFixed(2)} ${pv.wr[0]} ${pv.wr[1]})`);
      if (this.glow && this.kind === 'natural') this.glow.setAttribute('opacity', (this.talking ? .6 : 0).toFixed(2));
      const bob = this.hover ? Math.sin(t * 1.6 + this.seed) * 4 : Math.sin(t * 1.1 + this.seed) * .8;
      this.svg.style.transform = `translateY(${(bob - hop).toFixed(2)}px)`;
    }
  }
  const owlIO = new IntersectionObserver(es => es.forEach(e => { if (e.target.owl) e.target.owl.visible = e.isIntersecting; }), { rootMargin: '120px' });
  $$('[data-owl]').forEach(h => { if (h.tagName === 'VABES-OWL') return; const o = new Owl(h); if (o.svg) owlIO.observe(h); });

  let last = performance.now() / 1000, rafId = 0;
  const hooks = new Set();
  function loop(now) {
    const t = now / 1000, dt = Math.min(.05, t - last); last = t;
    for (const o of owls) if (o.visible) o.frame(t, dt);
    for (const h of hooks) h(t, dt);
    rafId = requestAnimationFrame(loop);
  }
  const start = () => { cancelAnimationFrame(rafId); if (reduced.matches || doc.hidden) { for (const o of owls) o.frame(0, 1); return; } last = performance.now() / 1000; rafId = requestAnimationFrame(loop); };
  doc.addEventListener('visibilitychange', start); reduced.addEventListener?.('change', start);
  requestAnimationFrame(start);

  /* ——— Guides: arrive, gesture, say hello on click ——— */
  const gio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; const g = e.target; g.classList.add('is-in'); gio.unobserve(g);
    const o = g.querySelector('[data-owl]')?.owl; if (o) setTimeout(() => o.gesture(g.querySelector('[data-owl]').dataset.gesture || 'auto'), 450);
  }), { threshold: .4 });
  $$('[data-guide]').forEach(g => {
    gio.observe(g);
    const btn = g.querySelector('.guide-owl'), cap = g.querySelector('.guide-bubble span');
    btn?.addEventListener('click', () => {
      let bubble = g.querySelector('.speech');
      if (!bubble) { bubble = doc.createElement('div'); bubble.className = 'speech speech--guide'; bubble.hidden = true; bubble.innerHTML = '<p></p>'; g.append(bubble); }
      speak(g.dataset.guide, btn.owl, bubble, bubble.querySelector('p'));
    });
  });

  /* ——— Hero: orbiting tools, beams to Sofa, greeting ——— */
  const stage = $('[data-orbit]');
  if (stage) {
    const chips = $$('[data-chip]', stage), beams = $('[data-beams]', stage), sofa = $('.hero-owl', stage)?.owl;
    const NS = 'http://www.w3.org/2000/svg';
    beams.innerHTML = '<defs><linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7fe6f5" stop-opacity=".1"/><stop offset=".5" stop-color="#dfc79f"/><stop offset="1" stop-color="#b9a8f5" stop-opacity=".2"/></linearGradient></defs>';
    const paths = chips.map(() => { const p = doc.createElementNS(NS, 'path'); beams.append(p); return p; });
    const STATUS = {
      en: [['Architecture', 'Reviewing the plan', 'Plan approved'], ['Building', 'Iteration 14', 'Result recorded'], ['Review', 'Checking a diff', 'Review done'], ['Research', 'Reading docs', 'Notes saved'], ['Operations', 'Running a skill', 'Task handed back'], ['Any loop', 'Running', 'Waiting for you']],
      ru: [['Архитектура', 'Проверяет план', 'План согласован'], ['Пишет код', 'Итерация 14', 'Результат записан'], ['Ревью', 'Смотрит изменения', 'Ревью готово'], ['Анализ', 'Читает документацию', 'Заметки сохранены'], ['Операции', 'Выполняет навык', 'Задача сдана'], ['Любой цикл', 'В работе', 'Ждёт вашего решения']]
    }[lang];
    let base = 0, ping = -1, pingAt = 0, step = 0;
    const pos = [];
    hooks.add((t, dt) => {
      if (!stage.isConnected) return;
      const W = stage.clientWidth, H = stage.clientHeight, mobile = W < 460;
      base += dt * (Math.PI * 2 / 70);
      const rx = W * (mobile ? .42 : .47), ry = W * (mobile ? .2 : .18), cx = W / 2, cy = H * .52;
      chips.forEach((c, i) => {
        const a = base + i / chips.length * Math.PI * 2, depth = Math.sin(a);
        const w = c.offsetWidth, h = c.offsetHeight;
        let x = cx + Math.cos(a) * rx, y = cy + depth * ry;
        x = clamp(x, w / 2 + 2, W - w / 2 - 2);
        const sc = .82 + (depth + 1) * .1;
        c.style.transform = `translate(${(x - w / 2).toFixed(1)}px,${(y - h / 2).toFixed(1)}px) scale(${sc.toFixed(3)})`;
        c.style.zIndex = depth > -.05 ? 8 : 2; c.style.opacity = (.55 + (depth + 1) * .225).toFixed(2);
        pos[i] = [x, y, depth];
        const sx = cx, sy = H * .47, mx = (x + sx) / 2, my = Math.min(y, sy) - 60;
        paths[i].setAttribute('d', `M${(x / W * 600).toFixed(1)} ${(y / H * 600).toFixed(1)} Q${(mx / W * 600).toFixed(1)} ${(my / H * 600).toFixed(1)} ${(sx / W * 600).toFixed(1)} ${(sy / H * 600).toFixed(1)}`);
      });
      if (t - pingAt > 2.8) {
        pingAt = t; if (ping >= 0) { chips[ping].classList.remove('is-ping'); paths[ping].classList.remove('is-on'); }
        ping = (ping + 1 + Math.floor(Math.random() * 2)) % chips.length; step = (step + 1) % 3;
        chips[ping].classList.add('is-ping'); paths[ping].classList.add('is-on');
        const st = chips[ping].querySelector('[data-chip-status]'); if (st) st.textContent = STATUS[ping][step];
      }
      if (sofa && ping >= 0 && pos[ping] && performance.now() - pointer.at > 2500) sofa.lookAt(clamp((pos[ping][0] - W / 2) / (W * .45), -1, 1), clamp((pos[ping][1] - H * .47) / (H * .4), -1, 1));
      else sofa?.lookAt(null);
    });
    // Second orbit: models on a tilted, near-vertical ellipse, slower and in the opposite direction (atom look).
    const mchips = $$('[data-mchip]', stage); let mbase = 0;
    hooks.add((t, dt) => {
      if (!mchips.length) return;
      const W = stage.clientWidth, H = stage.clientHeight, mobile = W < 460;
      mbase -= dt * (Math.PI * 2 / 110);
      const rx = W * (mobile ? .3 : .34), ry = H * (mobile ? .36 : .4), cx = W / 2, cy = H * .5, tilt = -0.42;
      mchips.forEach((c, i) => {
        const a = mbase + i / mchips.length * Math.PI * 2, depth = Math.cos(a);
        const ex = Math.cos(a + Math.PI / 2) * rx, ey = Math.sin(a + Math.PI / 2) * ry;
        const x = cx + ex * Math.cos(tilt) - ey * Math.sin(tilt), y = cy + ex * Math.sin(tilt) + ey * Math.cos(tilt);
        const w = c.offsetWidth, h = c.offsetHeight, sc = .78 + (depth + 1) * .1;
        c.style.transform = `translate(${(clamp(x, w / 2, W - w / 2) - w / 2).toFixed(1)}px,${(clamp(y, h / 2, H - h / 2) - h / 2).toFixed(1)}px) scale(${sc.toFixed(3)})`;
        c.style.zIndex = depth > 0 ? 7 : 1; c.style.opacity = (.5 + (depth + 1) * .25).toFixed(2);
      });
    });
    const hello = $('[data-hello]', stage), bubble = $('[data-speech]', stage), hint = $('[data-hello-hint]', stage);
    hello?.addEventListener('click', () => { hint?.classList.add('is-hidden'); speak('sofa', hello.owl, bubble, $('[data-speech-text]', bubble)); });
    setTimeout(() => sofa?.gesture('wave'), 1200);
  }

  /* ——— Steps: auto-advance, click to choose ——— */
  const steps = $('[data-steps]'), art = $('[data-steps-art]');
  if (steps) {
    const items = $$('li', steps); let cur = 0, timer = 0;
    const set = i => { cur = i; items.forEach((li, j) => li.classList.toggle('is-active', j === i)); art?.setAttribute('data-active', String(i)); };
    const auto = () => { clearInterval(timer); if (!reduced.matches) timer = setInterval(() => set((cur + 1) % items.length), 4200); };
    items.forEach((li, i) => { li.tabIndex = 0; li.addEventListener('click', () => { set(i); auto(); }); li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(i); auto(); } }); });
    set(0); new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? auto() : clearInterval(timer))).observe(steps);
  }

  /* ——— Device tilt ——— */
  $$('[data-tilt]').forEach(d => {
    d.parentElement.addEventListener('pointermove', e => { if (reduced.matches) return; const r = d.getBoundingClientRect(); d.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 10 - 4); d.style.setProperty('--rx', -((e.clientY - r.top) / r.height - .5) * 8 + 2); });
    d.parentElement.addEventListener('pointerleave', () => { d.style.removeProperty('--ry'); d.style.removeProperty('--rx'); });
  });

  /* ——— Journal filters ——— */
  $$('[data-journal-filter]').forEach(b => b.addEventListener('click', () => {
    $$('[data-journal-filter]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    $$('[data-journal-category]').forEach(c => { c.hidden = b.dataset.journalFilter !== 'all' && c.dataset.journalCategory !== b.dataset.journalFilter; });
  }));

  /* ——— Dock: fixed quick navigation without speech or motion ——— */
  const dock = $('[data-dock]');
  if (dock) {
    dock.hidden = false;
    const toggle = $('[data-dock-toggle]', dock), menu = $('[data-dock-menu]', dock);
    const close = () => { menu.hidden = true; toggle.setAttribute('aria-expanded', 'false'); };
    toggle.addEventListener('click', () => { const open = menu.hidden; menu.hidden = !open; toggle.setAttribute('aria-expanded', String(open)); });
    doc.addEventListener('click', e => { if (!dock.contains(e.target)) close(); });
    doc.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { close(); toggle.focus(); } });
  }

  /* The existing atelier keeps its layout; a shared-registry controller owns its selected character. */
  globalThis.VabesMountTeamAtelier?.();

})();
