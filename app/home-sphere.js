/* Established Luna SceneStage aura, compact and anchored to the real ship deck. */
(() => {
  'use strict';
  globalThis.VabesHomeSphere = {
    mount(stage) {
      const doc = stage.ownerDocument;
      const style = doc.createElement('style');
      style.textContent = `
.vfh-owl-sphere{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);width:420px;height:420px;border:0;border-radius:50%;background:transparent;cursor:pointer;z-index:0;padding:0;touch-action:none;overflow:hidden;filter:none}
.vfh-ship-aura{position:absolute;inset:10% 10% 28% 10%;border-radius:50%;pointer-events:none;z-index:0;background:
  radial-gradient(circle at 50% 46%,#ff3b3b44 0%,#e11d1d24 28%,#9a101014 46%,transparent 68%),
  radial-gradient(circle at 50% 50%,transparent 52%,#ff4d4d36 58%,#c41e1e1a 66%,transparent 74%);
  box-shadow:0 0 30px #ff2a2a38,inset 0 0 36px #ff1f1f22;filter:saturate(1.08)}
.vfh-ship-aura:after{content:'';position:absolute;inset:18%;border-radius:50%;border:1px solid #ff6b6b55;box-shadow:0 0 18px #ff303044}
.vfh-sphere-screen{position:absolute;left:28%;right:28%;top:30%;bottom:38%;border-radius:50%;z-index:2;overflow:hidden;display:grid;place-items:center;place-content:center;padding:8px;text-align:center;font:10px/1.35 Inter,'Segoe UI',sans-serif;color:#f6e6d4;background:rgba(12,8,8,.5);box-shadow:inset 0 0 20px #ff2a2a18;pointer-events:none;backdrop-filter:blur(1px)}
.vfh-sphere-screen:empty:after{content:'Сфера\\A хаб связи';white-space:pre}
.vfh-owl-sphere svg{width:100%!important;height:100%!important;pointer-events:none;opacity:.78}
.vfh-pool-ring,.vfh-pool-ring2,.vfh-sphere-corona,.vfh-aura,.vfh-aura-glow{display:none!important}
.vfh-center{z-index:4!important}
.vfh-owl-sphere{z-index:0!important}
.vfh-center>.vfh-name{display:none!important;z-index:5}
.vfh-pool-caption{position:absolute;left:-30px;right:-30px;top:auto;bottom:8px;font:11px/1.5 Inter,'Segoe UI',sans-serif;color:#d8ccae;text-align:center;padding-top:5px}
.vfh-pool-dialog{width:min(470px,94vw);background:#22251f;color:#e8dfca;border:1px solid #a18e5d;border-radius:18px;padding:24px;font:14px/1.5 Inter,'Segoe UI',sans-serif}
.vfh-pool-dialog::backdrop{background:#0008}
.vfh-pool-list{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.vfh-pool-list button{background:#ffffff04;border:1px solid #9b8b6255;border-radius:12px;color:inherit;padding:10px;cursor:grab}
.vfh-pool-list svg{width:70px;height:70px;display:block;margin:auto}
.vfh-pool-dialog h3{margin-top:0}
.vfh-pool-dialog p{font-size:12px;color:#b1b3a2}
.vfh-pool-close{margin-top:16px;padding:8px 16px;background:#393c2f;color:inherit;border:1px solid #94835e;border-radius:8px}
[data-owl-sphere].vfh-route-drop-candidate,[data-ship-aura].vfh-route-drop-candidate{box-shadow:none!important;outline:none!important}
`;
      style.textContent += `
.vfh-owl-sphere{overflow:visible;background:transparent!important;box-shadow:none!important;isolation:isolate}
.vfh-pool-ring,.vfh-pool-ring2,.vfh-sphere-corona{display:none!important}
.vfh-ship-aura--fire{display:block!important;background:
  radial-gradient(circle at 50% 50%,#ffe8a888 0%,#ffb34755 24%,#f59e0b33 42%,#ea580c18 55%,transparent 70%),
  radial-gradient(circle at 50% 50%,transparent 48%,#ffd24a44 56%,#f9731633 64%,transparent 74%);
  box-shadow:0 0 42px #ffb34777,0 0 80px #ea580033,inset 0 0 48px #ff6b0028;filter:saturate(1.15)}
.vfh-ship-aura--fire:after{content:'';position:absolute;inset:16%;border-radius:50%;border:1px solid #ffd24a77;box-shadow:0 0 22px #ff950055,0 0 36px #ffb34733}
.vfh-owl-sphere--fire{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border:0;border-radius:50%;padding:0;pointer-events:none;z-index:2!important;overflow:visible;isolation:isolate}
.vfh-luna-scene-host{display:block!important;position:absolute;inset:0;pointer-events:none;border-radius:50%;overflow:hidden}
.vfh-sphere-screen{background:transparent!important;box-shadow:none!important;left:29%;right:29%;top:30%;bottom:30%;backdrop-filter:none}
.vfh-sphere-screen:empty:after{display:none!important}
.vfh-luna-scene-host{display:block!important;animation:vfh-sphere-spin 140s linear infinite}
.vfh-sphere-veil{position:absolute;inset:5%;border-radius:50%;pointer-events:none;z-index:1;mix-blend-mode:screen;background:radial-gradient(circle at 50% 44%,rgba(255,255,255,.95) 0%,rgba(255,248,236,.55) 26%,rgba(255,200,120,.22) 48%,rgba(255,179,71,.08) 62%,transparent 72%);animation:vfh-sphere-spin 140s linear infinite}
.vfh-sphere-screen{animation:vfh-sphere-spin-reverse 140s linear infinite}
.vfh-hull-flame-bridge{position:absolute;pointer-events:none;z-index:0;transform:translate(-50%,0);overflow:visible;mix-blend-mode:screen;isolation:isolate}
.vfh-hull-flame-bridge::before{content:'';position:absolute;inset:0;background:linear-gradient(to bottom,rgba(255,179,71,.88) 0%,rgba(255,210,140,.62) 38%,rgba(255,255,255,.42) 72%,transparent 100%);filter:blur(9px);animation:vfh-flame-pulse 2.4s ease-in-out infinite}
.vfh-hull-flame-bridge::after{content:'';position:absolute;left:50%;bottom:-5%;width:140%;height:42%;transform:translate(-50%,0);border-radius:50%;background:conic-gradient(from 200deg,rgba(255,179,71,.65),rgba(255,255,255,.55),rgba(255,190,110,.5),rgba(255,255,255,.45));filter:blur(11px);animation:vfh-flame-vortex 10s linear infinite}
@keyframes vfh-sphere-spin{to{transform:rotate(360deg)}}
@keyframes vfh-sphere-spin-reverse{to{transform:rotate(-360deg)}}
@keyframes vfh-flame-pulse{50%{opacity:.82}100%{opacity:1}}
@keyframes vfh-flame-vortex{to{transform:translate(-50%,0) rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.vfh-luna-scene-host,.vfh-sphere-veil,.vfh-sphere-screen,.vfh-hull-flame-bridge::before,.vfh-hull-flame-bridge::after{animation:none!important}}
`;
      doc.head.append(style);

      const flameBridge = doc.createElement('span');
      flameBridge.className = 'vfh-hull-flame-bridge';
      flameBridge.dataset.decorative = 'hull-flame';
      flameBridge.setAttribute('aria-hidden', 'true');
      stage.append(flameBridge);

      const orb = doc.createElement('button');
      orb.type = 'button';
      orb.className = 'vfh-owl-sphere';
      orb.dataset.owlSphere = '';
      orb.dataset.shipGroup = 'main';
      orb.setAttribute('aria-label', 'Дисплей архитектора');
      orb.innerHTML = '<span class="vfh-ship-aura" data-ship-aura aria-hidden="true"></span><span class="vfh-sphere-screen" data-sphere-screen role="status" aria-live="polite" aria-label="Экран архитектора"></span><span class="vfh-pool-caption"></span>';
      stage.append(orb);
      const fireOrb = doc.createElement('span');
      fireOrb.className = 'vfh-owl-sphere--fire';
      fireOrb.dataset.shipFireSphere = '';
      fireOrb.setAttribute('aria-hidden', 'true');
      fireOrb.innerHTML = '<span class="vfh-ship-aura vfh-ship-aura--fire" data-ship-aura aria-hidden="true"></span>';
      orb.append(fireOrb);
      const sceneHost=doc.createElement('span');sceneHost.className='vfh-luna-scene-host';sceneHost.dataset.renderer='luna-three-scene';sceneHost.style.cssText='position:absolute;inset:0;display:block;pointer-events:none';orb.prepend(sceneHost);
      const veil = doc.createElement('span');
      veil.className = 'vfh-sphere-veil';
      veil.setAttribute('aria-hidden', 'true');
      orb.insertBefore(veil, orb.querySelector('.vfh-ship-aura'));
      const stopLuna=globalThis.VabesLunaScene?.mount?.(sceneHost);
      const caption = orb.querySelector('.vfh-pool-caption');
      const anchor = stage.closest('.vfh-root')?.querySelector('[data-helpers-toggle]');
      if (anchor) anchor.after(caption);
      caption.style.cssText = 'position:static;font:11px Inter,sans-serif;color:#c9bb9a;align-self:center;white-space:nowrap';

      let picker = null;
      let opened = false;
      let dead = false;
      let lastFit = '';

      function fit() {
        const a = stage.getBoundingClientRect();
        const figure = stage.querySelector('.vfh-center>.vfh-figure');
        const floor = figure?.querySelector('.vfh-console-floor');
        const consoleBox = figure?.querySelector('.vfh-console');
        const ring = [floor?.getBoundingClientRect?.(),consoleBox?.getBoundingClientRect?.(),figure?.getBoundingClientRect?.()].find(r=>r?.width>0&&r?.height>0);
        if (!a.width || !ring?.width) return;
        // Keep the ship above the dark information center.
        const figureBox=figure?.getBoundingClientRect(),hull=globalThis.VabesHomeLayout?.fleet?.main,deckY=consoleBox?.dataset.shipArt==='true'?ring.top+ring.height*(globalThis.VabesShipModel?.config(hull)?.floor||.36):ring.top+ring.height*.72;
        const attach = deckY - a.top;
        const baseSize = Math.round(Math.min(Math.max(ring.width, ring.height) * 1.38, (figureBox?.width || 280) * 1.1, a.width * .85));
        const size = Math.round(baseSize * 1.411);
        const cx = Math.round(ring.left + ring.width / 2 - a.left);
        const cy = Math.round(attach + size * 0.30);
        const fireSize = Math.round(baseSize * 0.74 * 1.15);
        const sunLift = 0.05;
        const key = cx + '|' + cy + '|' + size + '|' + sunLift;
        if (key === lastFit) return;
        lastFit = key;
        orb.style.left = cx + 'px';
        orb.style.top = cy + 'px';
        orb.dataset.anchor = 'ship-ring';
        orb.style.width = size + 'px';
        orb.style.height = size + 'px';
        orb.style.transform = 'translate(-50%,-50%)';
        fireOrb.style.left = '50%';
        fireOrb.style.top = `${(0.5 - sunLift) * 100}%`;
        fireOrb.style.width = fireSize + 'px';
        fireOrb.style.height = fireSize + 'px';
        fireOrb.style.transform = 'translate(-50%,-50%)';
        const perchRect = figure?.querySelector('.vfh-perch')?.getBoundingClientRect();
        const flameTop = perchRect?.height ? perchRect.top + perchRect.height * 0.5 - a.top : attach;
        flameBridge.style.left = cx + 'px';
        flameBridge.style.top = Math.round(flameTop) + 'px';
        flameBridge.style.width = Math.round(size * 0.34) + 'px';
        flameBridge.style.height = Math.max(10, Math.round(cy - flameTop + size * 0.2)) + 'px';
      }

      let fitTimer = 0;
      const scheduleFit = () => {
        clearTimeout(fitTimer);
        fitTimer = setTimeout(fit, 48);
      };
      const resize = new ResizeObserver(scheduleFit);
      resize.observe(stage);
      fit();
      doc.addEventListener('vabes-home-layout', scheduleFit);

      const all = () => [...stage.querySelectorAll('.vfh-helper[data-helper-id]')];
      const stored = (node) => globalThis.VabesHomeLayout?.get('hero:' + node.dataset.helperId) || {};
      const seated = (node) => !!globalThis.VabesHomeLayout?.seat?.('hero:' + node.dataset.helperId);
      const onMap = (node) => {
        const p = stored(node);
        return seated(node) || (p.inSphere !== true && Number.isFinite(p.x) && Number.isFinite(p.y));
      };
      const inside = (node) => {
        const p = stored(node);
        const hasPosition = Number.isFinite(p.x) && Number.isFinite(p.y);
        return !onMap(node) && (p.inSphere === true || !hasPosition);
      };

      function update() {
        const n = all().filter(inside).length;
        const label = 'Свободные совы · ' + n;
        if (caption.textContent !== label) caption.textContent = label;
        orb.setAttribute('aria-label', 'Дисплей архитектора · свободные совы: ' + n);
      }

      function release(node, event) {
        if (!inside(node)) return false;
        const a = stage.getBoundingClientRect();
        const x = event?.clientX ? Math.max(.1, Math.min(.9, (event.clientX - a.left) / a.width)) : .5;
        const y = event?.clientY ? Math.max(.1, Math.min(.9, (event.clientY - a.top) / a.height)) : .73;
        const layout = globalThis.VabesHomeLayout;
        layout?.beginHistoryBatch?.();
        try {
          doc.dispatchEvent(new CustomEvent('vabes-home-pool', { detail: { id: 'hero:' + node.dataset.helperId, inSphere: false, x, y } }));
        } finally {
          layout?.endHistoryBatch?.();
        }
        return true;
      }

      function findActor(node) {
        node.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
        if (globalThis.VabesHomeMapActions) {
          node.click();
          return;
        }
        if (!globalThis.VabesAgentSettings?.open) {
          if (!node.hasAttribute('tabindex')) node.tabIndex = -1;
          node.focus?.({ preventScroll: true });
          return;
        }
        globalThis.VabesAgentSettings.open(node.dataset.helperId, { resizable: true });
      }

      function closePicker() {
        picker?.remove();
        picker = null;
        opened = false;
        anchor?.setAttribute('aria-expanded', 'false');
      }

      function openPicker() {
        if (picker) {
          closePicker();
          return;
        }
        update();
        picker = doc.createElement('div');
        picker.className = 'vfh-pool-dialog';
        picker.dataset.subagentPicker = '';
        picker.setAttribute('role', 'dialog');
        picker.setAttribute('aria-label', 'Выбор субагента');
        picker.style.cssText = 'position:fixed;z-index:10030;padding:14px;width:min(360px,94vw);box-shadow:0 14px 45px #0007';
        const title = doc.createElement('h3');
        title.textContent = 'Выберите субагента';
        title.style.fontSize = '14px';
        picker.append(title);
        const list = doc.createElement('div');
        list.className = 'vfh-pool-list';
        list.style.gridTemplateColumns = 'repeat(4,minmax(0,1fr))';
        picker.append(list);
        for (const node of all()) {
          const home = inside(node);
          const button = doc.createElement('button');
          button.type = 'button';
          button.draggable = home;
          button.dataset.poolHero = node.dataset.helperId;
          button.disabled = !home && !onMap(node);
          button.style.cssText = 'font-size:10px;padding:5px;min-width:0';
          button.innerHTML = globalThis.VabesTeamArt?.svg(node.dataset.helperId, 'picker-' + node.dataset.helperId) || '';
          const svg = button.querySelector('svg');
          if (svg) svg.style.cssText = 'width:48px;height:48px';
          const name = doc.createElement('span');
          name.textContent = node.querySelector('.vfh-helper-name')?.textContent || node.dataset.helperId;
          button.append(name);
          const action = doc.createElement('small');
          action.textContent = home ? 'На карту' : onMap(node) ? 'На карте · Найти' : 'На карте';
          button.append(action);
          const hero = globalThis.VabesTeamArt?.characters.find((h) => h.id === node.dataset.helperId);
          button.title = (hero?.roleRu || '') + (onMap(node) ? ' · Уже на карте' : '');
          button.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (home) release(node);
            else if (onMap(node)) findActor(node);
            closePicker();
          };
          button.ondragstart = (e) => {
            if (!home) e.preventDefault();
            else e.dataTransfer.setData('text/vabes-owl', node.dataset.helperId);
          };
          list.append(button);
        }
        const close = doc.createElement('button');
        close.className = 'vfh-pool-close';
        close.textContent = 'Закрыть';
        close.onclick = closePicker;
        picker.append(close);
        doc.body.append(picker);
        const r = (anchor || orb).getBoundingClientRect();
        picker.style.left = Math.max(10, Math.min(innerWidth - picker.offsetWidth - 10, r.right - picker.offsetWidth)) + 'px';
        picker.style.top = Math.min(innerHeight - picker.offsetHeight - 10, r.bottom + 8) + 'px';
        opened = true;
        anchor?.setAttribute('aria-expanded', 'true');
      }

      orb.onclick = (e) => {
        if (e.target.closest?.('[data-sphere-screen] button,[data-sphere-screen] a,[data-sphere-action]')) return;
        openPicker();
      };
      function outside(e) {
        if (picker && !picker.contains(e.target) && !anchor?.contains(e.target) && !orb.contains(e.target)) closePicker();
      }
      doc.addEventListener('click', outside);
      function escape(e) {
        if (e.key === 'Escape') closePicker();
      }
      doc.addEventListener('keydown', escape);
      function dragover(e) {
        if (e.dataTransfer?.types.includes('text/vabes-owl')) e.preventDefault();
      }
      function drop(e) {
        const id = e.dataTransfer?.getData('text/vabes-owl');
        const node = all().find((n) => n.dataset.helperId === id);
        if (node) {
          e.preventDefault();
          release(node, e);
          closePicker();
        }
      }
      doc.addEventListener('dragover', dragover);
      doc.addEventListener('drop', drop);
      doc.addEventListener('vabes-home-layout', update);
      const observer = new MutationObserver(update);
      observer.observe(stage, { childList: true, subtree: true });
      update();

      function port(target) {
        const r = orb.getBoundingClientRect();
        if (!r.width || !target) return null;
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const dx = target.x - cx;
        const dy = target.y - cy;
        const rx = r.width * .34;
        const ry = r.height * .34;
        const k = 1 / Math.sqrt(dx * dx / (rx * rx) + dy * dy / (ry * ry) || 1);
        return { x: cx + dx * k, y: cy + dy * k };
      }

      return {
        openPicker,
        fit,
        port,
        destroy() {
          closePicker();
          doc.removeEventListener('click', outside);
          doc.removeEventListener('keydown', escape);
          caption.remove();
          dead = true;
          clearTimeout(fitTimer);
          resize.disconnect();
          doc.removeEventListener('vabes-home-layout', scheduleFit);
          observer.disconnect();
          doc.removeEventListener('dragover', dragover);
          doc.removeEventListener('drop', drop);
          doc.removeEventListener('vabes-home-layout', update);
          closePicker();
          stopLuna?.();
          flameBridge.remove();
          fireOrb.remove();
          orb.remove();
          style.remove();
        },
      };
    },
  };
})();
