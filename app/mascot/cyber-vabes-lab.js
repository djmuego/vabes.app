/* Live cyber Vabes puppet stage for mascot preview (quiet by default). */
(() => {
  'use strict';
  const stage = document.getElementById('cyberVabesStage');
  if (!stage || !globalThis.VabesPuppet?.mount) return;
  const select = document.getElementById('cyberVabesAction');
  const ru = () => document.documentElement.lang !== 'en';
  let puppet = null;
  let dead = false;
  let unsubscribeTeam = null;
  function syncPresentation() {
    if (dead || !puppet) return;
    const team = globalThis.VabesPreviewTeam;
    puppet.setPaused?.(!!team && (team.style !== 'cyber' || team.hero?.id !== '01-vabes'));
  }
  async function boot() {
    try {
      const mounted = await VabesPuppet.mount(stage, {
        rigUrl: '/mascot/cyber/vabes/rig.json',
        partsBase: '/mascot/cyber/vabes/parts/',
      });
      if (dead) { mounted.destroy?.(); return; }
      puppet = mounted;
      unsubscribeTeam = globalThis.VabesPreviewTeam?.subscribe?.(syncPresentation) || null;
      syncPresentation();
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
      if (dead) return;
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
      unsubscribeTeam?.();
      unsubscribeTeam = null;
      puppet?.destroy?.();
      puppet = null;
    },
    { once: true },
  );
  boot();
})();
