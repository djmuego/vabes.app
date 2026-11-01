import { expect, it } from 'vitest';
import { atmosphereLight } from './atmosphere-light';

it('extinguishes the full vertical beam and dims the backdrop in privacy', () => {
  expect(atmosphereLight(true, true)).toEqual({ beam: 0, nebula: .03, stars: .15 });
});
it('uses a restrained nebula and no active beam while offline', () => {
  expect(atmosphereLight(true, false)).toEqual({ beam: 1, nebula: .14, stars: 1 });
  expect(atmosphereLight(false, false).beam).toBe(0);
  expect(atmosphereLight(false, false).nebula).toBeLessThan(.15);
});
