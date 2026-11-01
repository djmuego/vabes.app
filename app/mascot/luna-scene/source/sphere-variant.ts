export type SphereVariant = 'proc' | 'image';
export const SPHERE_SCALE = 1.3 * 1.18;
export function sphereVariant(search: string): SphereVariant {
  return new URLSearchParams(search).get('sphere') === 'proc' ? 'proc' : 'image';
}
