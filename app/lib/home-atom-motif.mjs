/**
 * W94 slice 2 — central atom orbit motif (gray + red decor, single timeline).
 */

export const ATOM_ORBIT_CENTER = Object.freeze({ cx: 300, cy: 300 });

/** CSS custom properties for atom strokes (decorative, not semantic error red). */
export function atomMotifRootVarBlock() {
  return [
    '--vfh-atom-gray:#3a3d42',
    '--vfh-atom-gray-soft:#3a3d4247',
    '--vfh-atom-red:#c4615f',
    '--vfh-atom-red-soft:#c4615f66',
    '--vfh-atom-gold-soft:#d6c4a524',
  ].join(';');
}

/**
 * @param {number} phaseSec — monotonic scene phase in seconds
 * @param {{ reducedMotion?: boolean }} [options]
 */
export function computeAtomRotorTransforms(phaseSec, options = {}) {
  const { cx, cy } = ATOM_ORBIT_CENTER;
  if (options.reducedMotion === true) {
    const frozen = 'rotate(18 300 300)';
    return { primary: frozen, secondary: 'rotate(-12 300 300)' };
  }
  const p = Number(phaseSec) || 0;
  const primary = ((p * 5) % 360 + 360) % 360;
  const secondary = (((-p * 3) % 360) + 360) % 360;
  return {
    primary: `rotate(${primary} ${cx} ${cy})`,
    secondary: `rotate(${secondary} ${cx} ${cy})`,
  };
}

/**
 * @param {string} flowHomeCss
 */
export function assertAtomMotifAuraVisible(flowHomeCss) {
  const hidden = /\.vfh-aura\s*\{[^}]*display\s*:\s*none\s*!important/i.test(flowHomeCss);
  if (hidden) throw new Error('vfh-aura must remain visible for atom motif');
  if (!flowHomeCss.includes('--vfh-atom-red:#c4615f')) {
    throw new Error('atom decor red token missing from flow-home styles');
  }
}

/**
 * @param {string} flowHomeJs
 */
export function assertAtomMotifWired(flowHomeJs) {
  if (!flowHomeJs.includes('VabesHomeAtomMotif')) {
    throw new Error('flow-home must use VabesHomeAtomMotif for orbit rotation');
  }
  if (/aura\.hidden\s*=\s*true/.test(flowHomeJs) || /aura\.style\.display\s*=\s*['"]none['"]/.test(flowHomeJs)) {
    throw new Error('flow-home must not hide aura element inline');
  }
}
