/* Cyber team style: toggle live hero stage visibility and roster hover dance. */
(() => {
  'use strict';
  const team = globalThis.VabesPreviewTeam;
  const cartoonPanel = document.querySelector('.workbench .stage');
  const cyberCard = document.getElementById('cyberVabesCard');
  if (!team || !cartoonPanel || !cyberCard) return;

  let dead = false;
  let rosterDance = null;

  function applyCyberUi(active) {
    cyberCard.hidden = !active;
    cartoonPanel.hidden = active;
  }

  function wireRosterDance() {
    const tile = document.querySelector('#mainTeamGrid [data-hero="01-vabes"], #teamGrid [data-hero="01-vabes"]');
    if (!tile || tile.dataset.cyberDance === '1') return;
    tile.dataset.cyberDance = '1';
    tile.addEventListener('mouseenter', () => {
      if (dead || team.style !== 'cyber') return;
      globalThis.dispatchEvent(new CustomEvent('vabes-cyber-roster-dance'));
    });
  }

  globalThis.addEventListener('vabes-cyber-vabes-ready', ev => {
    rosterDance = ev.detail?.puppet || null;
  });
  globalThis.addEventListener('vabes-cyber-roster-dance', () => {
    if (dead || !rosterDance || rosterDance.isBusy?.()) return;
    rosterDance.play('dance');
  });

  team.subscribe(() => {
    if (dead) return;
    const active = team.style === 'cyber';
    applyCyberUi(active);
    if (active) {
      if (team.hero?.id !== '01-vabes') team.selectHero('01-vabes');
      wireRosterDance();
    }
  });

  if (team.style === 'cyber') {
    applyCyberUi(true);
    if (team.hero?.id !== '01-vabes') team.selectHero('01-vabes');
    wireRosterDance();
  }

  globalThis.addEventListener(
    'pagehide',
    () => {
      dead = true;
      rosterDance = null;
    },
    { once: true },
  );
})();
