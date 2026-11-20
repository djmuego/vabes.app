/* Retired experiment: keep the old served URL inert for running-server compatibility. */
(() => {
  'use strict';
  document.querySelectorAll('.cyber-home-stage').forEach(node => node.remove());
  document.querySelectorAll('.vfh-root[data-cyber]').forEach(node => { node.dataset.cyber = 'false'; });
})();
