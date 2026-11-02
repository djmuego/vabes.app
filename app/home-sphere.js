/* Home hub sphere: solar disc on the ship hull ring, pool picker on outer click. */
(() => {
  'use strict';
  globalThis.VabesHomeSphere = {
    mount(stage) {
      const doc = stage.ownerDocument;
      const style = doc.createElement('style');
      style.textContent = `
.vfh-owl-sphere{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);width:420px;height:420px;border:0;border-radius:50%;background:transparent;cursor:pointer;z-index:0;padding:0;touch-action:none;overflow:hidden;isolation:isolate}
.vfh-luna-scene-host{position:absolute;inset:0;display:block;border-radius:50%;overflow:hidden;pointer-events:none;z-index:1}
.vfh-luna-scene-host canvas{width:100%!important;height:100%!important;display:block;vertical-align:top}
.vfh-sphere-screen{position:absolute;inset:0;z-index:3;display:grid;place-items:center;padding:8px;text-align:center;pointer-events:none}
.vfh-sphere-brand{pointer-events:auto;position:relative;z-index:3;font:600 11px/1.2 Inter,'Segoe UI',sans-serif;letter-spacing:.04em;color:#2a1808;text-decoration:none;border-radius:8px;padding:4px 8px;background:rgba(255,255,255,.35)}
.vfh-sphere-brand:hover,.vfh-sphere-brand:focus-visible{color:#130d05;background:rgba(255,255,255,.55);outline:2px solid rgba(42,24,8,.35);outline-offset:2px}
.vfh-owl-sphere svg{width:100%!important;height:100%!important;pointer-events:none;opacity:.78}
.vfh-pool-ring,.vfh-pool-ring2,.vfh-sphere-corona,.vfh-aura,.vfh-aura-glow{display:none!important}
.vfh-center{z-index:4!important}.vfh-center>.vfh-name{display:none!important;z-index:5}
.vfh-pool-caption{position:absolute;left:-30px;right:-30px;top:auto;bottom:8px;font:11px/1.5 Inter,'Segoe UI',sans-serif;color:#d8ccae;text-align:center;padding-top:5px}
.vfh-pool-dialog{width:min(470px,94vw);background:#22251f;color:#e8dfca;border:1px solid #a18e5d;border-radius:18px;padding:24px;font:14px/1.5 Inter,'Segoe UI',sans-serif}
.vfh-pool-dialog::backdrop{background:#0008}.vfh-pool-list{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.vfh-pool-list button{background:#ffffff04;border:1px solid #9b8b6255;border-radius:12px;color:inherit;padding:10px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;line-height:1.25}
.vfh-pool-list button[disabled]{opacity:.45;cursor:not-allowed}
.vfh-pool-list button .vfh-pool-name{display:block;font-weight:600;font-size:11px}
.vfh-pool-list button .vfh-pool-action{display:block;font-size:9px;color:#b1b3a2}
.vfh-pool-list svg{width:70px;height:70px;display:block;margin:auto}
.vfh-pool-dialog h3{margin-top:0}.vfh-pool-dialog p{font-size:12px;color:#b1b3a2}
.vfh-pool-close{margin-top:16px;padding:8px 16px;background:#393c2f;color:inherit;border:1px solid #94835e;border-radius:8px}
[data-owl-sphere].vfh-route-drop-candidate{box-shadow:none!important;outline:none!important}
`;
      doc.head.append(style);

      const orb = doc.createElement('button');
      orb.type = 'button';
      orb.className = 'vfh-owl-sphere';
      orb.dataset.owlSphere = '';
      orb.dataset.shipGroup = 'main';
      orb.setAttribute('aria-label', 'Дисплей архитектора');
      orb.innerHTML =
        '<span class="vfh-sphere-screen" data-sphere-screen role="status" aria-live="polite" aria-label="Экран архитектора">' +
        '<a class="vfh-sphere-brand" href="https://vabes.app/" target="_blank" rel="noopener noreferrer" data-sphere-action="brand">vabes.app</a></span>' +
        '<span class="vfh-pool-caption"></span>';
      stage.append(orb);
      const sceneHost = doc.createElement('span');
      sceneHost.className = 'vfh-luna-scene-host';
      sceneHost.dataset.renderer = 'luna-three-scene';
      sceneHost.setAttribute('aria-hidden', 'true');
      orb.prepend(sceneHost);
      const stopLuna = globalThis.VabesLunaScene?.mount?.(sceneHost);
      const caption = orb.querySelector('.vfh-pool-caption');
      const anchor = stage.closest('.vfh-root')?.querySelector('[data-helpers-toggle]');
      if (anchor) anchor.after(caption);
      caption.style.cssText = 'position:static;font:11px Inter,sans-serif;color:#c9bb9a;align-self:center;white-space:nowrap';

      let picker = null;
      let opened = false;
      let dead = false;
      let lastFit = '';
      const figure = stage.querySelector('.vfh-center>.vfh-figure');

      function hullRingRect() {
        const floor = figure?.querySelector('.vfh-console-floor');
        const consoleBox = figure?.querySelector('.vfh-console');
        const floorBox = floor?.getBoundingClientRect?.();
        const shipBox = consoleBox?.getBoundingClientRect?.();
        if (floorBox?.width > 0) return floorBox;
        if (shipBox?.width > 0) {
          return {
            left: shipBox.left + shipBox.width * 0.12,
            top: shipBox.top + shipBox.height * 0.07,
            width: shipBox.width * 0.76,
            height: shipBox.height * 0.8,
          };
        }
        return figure?.getBoundingClientRect?.();
      }

      function fit() {
        if (dead) return;
        const a = stage.getBoundingClientRect();
        const hubRect = hullRingRect();
        if (!a.width || !hubRect?.width) return;
        const shipRect = figure?.querySelector('.vfh-console')?.getBoundingClientRect?.();
        const body = shipRect?.width > 0 ? shipRect : hubRect;
        const size = Math.round(Math.min(body.width * .90, a.width * .92));
        const cx = Math.round(body.left + body.width / 2 - a.left);
        const cy = Math.round(body.bottom - a.top + size * .13);
        const key = cx + '|' + cy + '|' + size;
        if (key === lastFit) return;
        lastFit = key;
        orb.style.left = cx + 'px';
        orb.style.top = cy + 'px';
        orb.dataset.anchor = 'ship-ring';
        orb.style.width = size + 'px';
        orb.style.height = size + 'px';
        orb.style.transform = 'translate(-50%, -50%)';
        orb.style.borderRadius = '50%';
      }

      let fitTimer = 0;
      const scheduleFit = () => {
        clearTimeout(fitTimer);
        fitTimer = setTimeout(fit, 48);
      };
      const resize = new ResizeObserver(scheduleFit);
      resize.observe(stage);
      if (figure) resize.observe(figure);
      const consoleEl = figure?.querySelector('.vfh-console');
      const floorEl = figure?.querySelector('.vfh-console-floor');
      if (consoleEl) resize.observe(consoleEl);
      if (floorEl) resize.observe(floorEl);
      fit();
      const settleTimer = doc.defaultView.setTimeout(scheduleFit, 650);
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
        if (picker) return;
        update();
        picker = doc.createElement('div');
        picker.className = 'vfh-pool-dialog';
        picker.dataset.subagentPicker = '';
        picker.setAttribute('role', 'dialog');
        picker.setAttribute('aria-modal', 'true');
        picker.setAttribute('aria-label', 'Выбор субагента');
        picker.style.cssText = 'position:fixed;z-index:10030;padding:14px;width:min(360px,94vw);box-shadow:0 14px 45px #0007';
        const title = doc.createElement('h3');
        title.textContent = 'Кого добавить на карту?';
        title.style.fontSize = '14px';
        picker.append(title);
        const hint = doc.createElement('p');
        hint.textContent = 'Нажмите на субагента — окно закроется, выбор применится.';
        hint.style.cssText = 'margin:0 0 10px;font-size:11px;color:#b1b3a2';
        picker.append(hint);
        const list = doc.createElement('div');
        list.className = 'vfh-pool-list';
        list.style.gridTemplateColumns = 'repeat(4,minmax(0,1fr))';
        picker.append(list);
        for (const node of all()) {
          const home = inside(node);
          const hero = globalThis.VabesTeamArt?.characters?.find((h) => h.id === node.dataset.helperId);
          const displayName = hero?.nameRu || node.querySelector('.vfh-helper-name')?.textContent || node.dataset.helperId;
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
          name.className = 'vfh-pool-name';
          name.textContent = displayName;
          button.append(name);
          const action = doc.createElement('small');
          action.className = 'vfh-pool-action';
          action.textContent = home ? 'Добавить на карту' : onMap(node) ? 'Показать на карте' : 'Занят';
          button.append(action);
          button.title = (hero?.roleRu || '') + (home ? ' · Добавить на карту' : onMap(node) ? ' · Уже на карте' : '');
          button.setAttribute('aria-label', displayName + ': ' + action.textContent);
          button.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            closePicker();
            if (home) release(node, e);
            else if (onMap(node)) findActor(node);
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
        if (e.target.closest?.('[data-sphere-screen] a,[data-sphere-action]')) return;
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
          doc.defaultView.clearTimeout(settleTimer);
          clearTimeout(fitTimer);
          resize.disconnect();
          doc.removeEventListener('vabes-home-layout', scheduleFit);
          observer.disconnect();
          doc.removeEventListener('dragover', dragover);
          doc.removeEventListener('drop', drop);
          doc.removeEventListener('vabes-home-layout', update);
          closePicker();
          stopLuna?.();
          orb.remove();
          style.remove();
        },
      };
    },
  };
})();
