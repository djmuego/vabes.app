import { describe, expect, it } from 'vitest';
import { canvasSide, WIDGET_SIZES } from '../widget/widget-geometry';
import { COMPACT_RING_RADIUS, compactPixelRatio, compactZoom, COMPACT_SPHERE_RADIUS } from './compact';

describe('compact scene fit', () => {
  it.each(WIDGET_SIZES)('puts the photo disc at %i px and the thin ring inside the window', (size) => {
    const zoom = compactZoom(size);
    expect(COMPACT_SPHERE_RADIUS * zoom).toBeCloseTo(size / 2, 6);
    const half = canvasSide(size) / 2;
    expect(COMPACT_RING_RADIUS * zoom).toBeLessThanOrEqual(half - 1);
    expect(COMPACT_RING_RADIUS * zoom).toBeGreaterThan(size / 2);
  });

  it('uses the device ratio up to 2 and 1 for garbage', () => {
    expect(compactPixelRatio(1)).toBe(1);
    expect(compactPixelRatio(1.5)).toBe(1.5);
    expect(compactPixelRatio(3)).toBe(2);
    expect(compactPixelRatio(0)).toBe(1);
    expect(compactPixelRatio(Number.NaN)).toBe(1);
  });
});
