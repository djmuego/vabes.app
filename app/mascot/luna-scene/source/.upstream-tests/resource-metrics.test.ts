import { expect, it } from 'vitest';
import { Group, Mesh, PlaneGeometry, ShaderMaterial, Texture } from 'three';
import { sceneAllocation } from './resource-metrics';

it('includes decoded shader textures and mipmaps once when uniforms share a texture', () => {
  const texture = new Texture({ width: 1024, height: 1024 }), geometry = new PlaneGeometry();
  const material = new ShaderMaterial({ uniforms: { uMap: { value: texture }, sameMap: { value: texture } } });
  const scene = new Group().add(new Mesh(geometry, material));
  try {
    const allocation = sceneAllocation(scene, [], 1440, 900);
    expect(allocation.imageBytes).toBeCloseTo(1024 * 1024 * 4 * (1 + 4 / 3));
    expect(allocation.estimatedEngineBytes).toBeGreaterThan(allocation.imageBytes);
  } finally { texture.dispose(); geometry.dispose(); material.dispose(); }
});
