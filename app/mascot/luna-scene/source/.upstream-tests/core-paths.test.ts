import { expect, it } from 'vitest';
import { CORE_RADIUS, coreBands } from './core-paths';

it('keeps the fine threads on a spherical surface instead of an uneven silhouette', () => {
  const threads = coreBands(false).filter(band => band.width < CORE_RADIUS * .02);
  expect(threads.length).toBeGreaterThanOrEqual(40);
  expect(threads.length).toBeLessThanOrEqual(60);
  for (const band of threads) for (const point of band.points) expect(point.length()).toBeCloseTo(CORE_RADIUS, 6);
});

it('separates broad glass ribbons, outer petals and the central swirl', () => {
  const glass = coreBands(false).filter(band => band.width >= CORE_RADIUS * .08);
  expect(glass.length).toBeGreaterThanOrEqual(3);
  expect(glass.length).toBeLessThanOrEqual(5);
  expect(glass.every(band => band.width <= CORE_RADIUS * .14)).toBe(true);
  const petals = glass.filter(band => Math.min(...band.points.map(point => point.length())) >= CORE_RADIUS * 1.05);
  expect(petals.length).toBeGreaterThanOrEqual(2);
  expect(petals.every(band => Math.max(...band.points.map(point => point.length())) <= CORE_RADIUS * 1.25)).toBe(true);
  expect(glass.some(band => band.points.some(point => point.length() < CORE_RADIUS * .3))).toBe(true);
  expect(coreBands(false).every(band => band.points.every(point => point.length() <= CORE_RADIUS * 1.25 + 1e-6))).toBe(true);
});
