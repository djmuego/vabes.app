import { expect, it } from 'vitest';
import { cardEdge, linkActivity, linkControls, pulseAt, routeTask } from './link-anchors';

it('ends on the exact near card boundary for side, above and resized cards', () => {
  const centre = { x: 700, y: 390 };
  expect(cardEdge(centre, { left: 100, top: 120, width: 300, height: 260 }).x).toBe(400);
  expect(cardEdge(centre, { left: 1100, top: 330, width: 300, height: 100 }).x).toBe(1100);
  expect(cardEdge(centre, { left: 600, top: 20, width: 200, height: 100 }).y).toBe(120);
  expect(cardEdge(centre, { left: 100, top: 120, width: 340, height: 260 }).x).toBe(440);
});

it('keeps another real task running on the same card while one task waits for approval', () => {
  const waiting = { executor: 'codex', status: 'awaiting_confirmation' }, running = { executor: 'codex', status: 'running' };
  expect(routeTask([waiting, running], 'executor:codex')).toBe(running);
  expect(routeTask([waiting, running], 'executor:claude')).toBeUndefined();
});

it('does not invent movement: only online running flows; pending stops even a fresh delegation', () => {
  expect(linkActivity(true, 'running', true)).toEqual({ active: true, waiting: false, packet: true, gold: true });
  expect(linkActivity(true, 'awaiting_confirmation', true)).toEqual({ active: false, waiting: true, packet: false, gold: true });
  expect(linkActivity(true, undefined, false)).toEqual({ active: false, waiting: false, packet: false, gold: false });
  expect(linkActivity(false, 'running', true).packet).toBe(false);
  expect(linkActivity(true, 'done', true).packet).toBe(true);
  for (const status of ['failed', 'cancelled', 'queued', undefined]) expect(linkActivity(true, status, true).packet).toBe(false);
});

it('leaves the sphere along the rim tangent and arrives along the ray to the card (B9)', () => {
  const centre = { x: 0, y: .6 }, radius = 1.2;
  for (const end of [{ x: 3, y: 2 }, { x: 3, y: -1 }, { x: -3, y: 2 }, { x: -3, y: -1 }, { x: 0, y: 3 }]) {
    const [p0, p1, p2, p3] = linkControls(centre, radius, end);
    expect(Math.hypot(p0.x - centre.x, p0.y - centre.y)).toBeCloseTo(radius, 9); // starts on the rim
    expect((p1.x - p0.x) * (p0.x - centre.x) + (p1.y - p0.y) * (p0.y - centre.y)).toBeCloseTo(0, 9); // tangent there
    expect(p3).toEqual(end);
    const cross = (p3.x - p2.x) * (end.y - centre.y) - (p3.y - p2.y) * (end.x - centre.x);
    expect(cross).toBeCloseTo(0, 9); // enters the card along the centre ray
    // the start slides toward the card, not away from it
    expect(Math.hypot(p1.x - end.x, p1.y - end.y)).toBeLessThan(Math.hypot(p0.x - end.x, p0.y - end.y));
  }
});

it('runs rare pulses: about a third of the time, never two at once', () => {
  const samples = Array.from({ length: 3200 }, (_, i) => pulseAt(10 + i / 1000)); // exactly one 3.2 s period
  const lit = samples.filter(p => p >= 0);
  expect(lit.length / samples.length).toBeCloseTo(1.1 / 3.2, 2);
  expect(Math.min(...lit)).toBeGreaterThanOrEqual(0); expect(Math.max(...lit)).toBeLessThan(1);
});
