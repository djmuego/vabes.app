/* Live cyber Vabes puppet stage for mascot preview (quiet by default). */
(() => {
  'use strict';
  const stage = document.getElementById('cyberVabesStage');
  if (!stage || !globalThis.VabesPuppet?.mount) return;
  const select = document.getElementById('cyberVabesAction');
  const ru = () => document.documentElement.lang !== 'en';
  let puppet = null;
  let dead = false;

  async function boot() {
    try {
      puppet = await VabesPuppet.mount(stage, {
        rigUrl: '/mascot/cyber/vabes/rig.json',
        partsBase: '/mascot/cyber/vabes/parts/',
      });
      puppet.setSound(false);
      puppet.setIdle(true);
      if (select) {
        select.replaceChildren();
        for (const name of puppet.actions) {
          const opt = document.createElement('option');
          opt.value = name;
          opt.textContent = name;
          select.appendChild(opt);
        }
        if (!select.value && puppet.actions.length) select.value = puppet.actions[0];
      }
      document.getElementById('cyberVabesPlay')?.addEventListener('click', () => {
        if (dead || !puppet || puppet.isBusy?.()) return;
        const action = select?.value || 'work';
        puppet.play(action);
      });
      document.getElementById('cyberVabesScene')?.addEventListener('click', () => {
        if (dead || !puppet || puppet.isBusy?.()) return;
        puppet.scene();
      });
      document.getElementById('cyberVabesDance')?.addEventListener('click', () => {
        if (dead || !puppet || puppet.isBusy?.()) return;
        puppet.play('dance');
      });
      globalThis.dispatchEvent(new CustomEvent('vabes-cyber-vabes-ready', { detail: { puppet } }));
    } catch (err) {
      const status = document.getElementById('cyberVabesStatus');
      if (status) {
        status.textContent = ru()
          ? 'Не удалось загрузить живого героя. Проверьте маршрут /mascot/cyber/vabes/.'
          : 'Could not load the live hero. Check the /mascot/cyber/vabes/ route.';
      }
      console.error(err);
    }
  }

  globalThis.addEventListener(
    'pagehide',
    () => {
      dead = true;
      puppet?.destroy?.();
      puppet = null;
    },
    { once: true },
  );

  boot();
})();
