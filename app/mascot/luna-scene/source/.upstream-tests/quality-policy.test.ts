import { expect, it } from 'vitest';
import { effectiveLow, QualityGuard, scenePixelRatio } from './quality-policy';
it('requires three consecutive slow seconds and resets across inactive time', () => {
  const guard = new QualityGuard(); guard.reset(0);
  for (let time = 0; time < 2950; time += 1000 / 30) expect(guard.frame(time)).toBe(false);
  expect(guard.frame(3100)).toBe(true);
  guard.reset(10_000);
  for (let time = 10_000; time < 12_000; time += 1000 / 30) expect(guard.frame(time)).toBe(false);
  guard.reset(50_000);
  expect(guard.frame(50_050)).toBe(false);
});
it('caps DPR and total pixels, including a 4K viewport', () => {
  expect(scenePixelRatio(1280, 724, 3, false)).toBeLessThanOrEqual(1.5);
  expect(scenePixelRatio(1280, 724, 3, true)).toBe(1);
  const dpr = scenePixelRatio(3840, 2160, 2, false);
  expect(3840 * 2160 * dpr * dpr).toBeCloseTo(1_200_000);
});
it('keeps normal mode at 60fps and does not accumulate isolated slow windows', () => {
  const guard = new QualityGuard(); guard.reset(0);
  for (let frame = 0; frame < 360; frame++) expect(guard.frame(frame * 1000 / 60)).toBe(false);
  guard.reset(10_000);
  for (let frame = 0; frame < 62; frame++) expect(guard.frame(10_000 + frame * 1000 / 30)).toBe(false);
  for (let frame = 0; frame < 130; frame++) expect(guard.frame(12_100 + frame * 1000 / 60)).toBe(false);
});

it('H2: a visible window without focus keeps drawing at 30 fps; the widget and a focused window are unchanged', () => {
  expect(effectiveLow(false, false, true)).toBe(false); // focused main window: full rate
  expect(effectiveLow(false, false, false)).toBe(true); // visible, no focus: 30 fps, not frozen
  expect(effectiveLow(true, false, true)).toBe(true); // explicit low stays low
  expect(effectiveLow(false, true, false)).toBe(false); // the widget is never focused and is capped elsewhere
});
