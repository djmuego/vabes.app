import { expect, it } from 'vitest';
import { sphereVariant, SPHERE_SCALE } from './sphere-variant';
import { coreGeometry } from './filaments';
import { WAVE_RIBBON_ID } from './core-paths';

it('supports only the two owner flags and increases the former radius by 18 percent', () => {
  expect(sphereVariant('?sphere=image')).toBe('image');
  expect(sphereVariant('?sphere=proc')).toBe('proc');
  expect(sphereVariant('?sphere=anything')).toBe('image');
  expect(sphereVariant('')).toBe('image');
  expect(SPHERE_SCALE / 1.3).toBeCloseTo(1.18);
});
it.each([false, true])('keeps the hybrid overlay at ten threads, four petals, four B9 wave ribbons and 64 sparks, low=%s', low => {
  const geometry = coreGeometry(low, true);
  try {
    expect(geometry.nodes.getAttribute('position').count).toBe(64);
    const ids = [...new Set(geometry.ribbons.getAttribute('aOrbit').array)];
    expect(ids.filter(id => id < 48)).toHaveLength(10);
    expect(ids.filter(id => id >= 60 && id < WAVE_RIBBON_ID)).toHaveLength(4);
    expect(ids.filter(id => id >= WAVE_RIBBON_ID)).toHaveLength(4);
    const colors = geometry.nodes.getAttribute('color');
    expect(Array.from({ length: colors.count }, (_, i) => colors.getX(i) > colors.getZ(i)).filter(Boolean)).toHaveLength(8);
  } finally { Object.values(geometry).forEach(item => item.dispose()); }
});
