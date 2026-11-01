import { expect, it } from 'vitest';
import { advanceHybrid, createHybridMotion } from './hybrid-motion';
import { deriveScene } from './scene-state';

// Микрофон разрешён, но голосовой сеанс не открыт: открытый сеанс — уже «слушаю» (B7).
const view = (status?: 'running' | 'awaiting_confirmation', privacy = false) => deriveScene({ online: true, micOn: true, capturing: false, privacy, processing: false, inputLevel: 0, outputLevel: 0, tasks: status ? [{ id: 'same-task', executor: 'codex', status, updatedAt: '2026-10-16T00:00:00Z' }] : [] });
it('uses a 108-second base rotation and nine-second breathing, bounded to 1.5 percent', () => {
  const motion = createHybridMotion();
  for (let i = 0; i < 2160; i++) advanceHybrid(motion, .05, view(), false, [0, 0]);
  expect(motion.angle).toBeCloseTo(Math.PI * 2);
  expect(motion.scale).toBeGreaterThanOrEqual(.985);
  expect(motion.scale).toBeLessThanOrEqual(1.015);
});
it('eases toward real running and waiting speeds without a phase jump', () => {
  const motion = createHybridMotion();
  advanceHybrid(motion, .05, view('running'), false, [0, 0]);
  expect(motion.speed).toBeGreaterThan(1);
  expect(motion.speed).toBeLessThan(1.5);
  for (let i = 0; i < 200; i++) advanceHybrid(motion, .05, view('running'), false, [0, 0]);
  expect(motion.speed).toBeCloseTo(1.5, 3);
  const angle = motion.angle;
  advanceHybrid(motion, .05, view('awaiting_confirmation'), false, [0, 0]);
  expect(motion.angle).toBeGreaterThan(angle);
  for (let i = 0; i < 200; i++) advanceHybrid(motion, .05, view('awaiting_confirmation'), false, [0, 0]);
  expect(motion.speed).toBeCloseTo(.25, 3);
});
it.each(['privacy', 'reduced', 'offline'] as const)('stops travel and tilt in %s; only reduced motion also stops the slow spin', reason => {
  const motion = createHybridMotion();
  advanceHybrid(motion, .05, view(), false, [1, -1]);
  const before = { ...motion };
  const state = view('running', reason === 'privacy');
  if (reason === 'offline') state.online = false;
  advanceHybrid(motion, 1, state, reason === 'reduced', [-1, 1]);
  expect([motion.travel, motion.tiltX, motion.tiltY]).toEqual([before.travel, before.tiltX, before.tiltY]);
  // Спящая / недоступная сфера «почти остановлена» (карта §21) — 0,12 скорости покоя
  // за один кадр, урезанный до 50 мс.
  const crawl = reason === 'reduced' ? 0 : .05 * .12;
  expect(motion.time - before.time).toBeCloseTo(crawl, 6);
  expect(motion.angle - before.angle).toBeCloseTo(crawl * Math.PI * 2 / 108, 6);
});
it('smooths pointer tilt within three degrees and clamps resumed frame deltas', () => {
  const motion = createHybridMotion();
  advanceHybrid(motion, 10, view(), false, [3, -3]);
  expect(motion.time).toBe(.05);
  expect(Math.abs(motion.tiltX)).toBeLessThan(Math.PI / 60);
  expect(Math.abs(motion.tiltY)).toBeLessThan(Math.PI / 60);
});
