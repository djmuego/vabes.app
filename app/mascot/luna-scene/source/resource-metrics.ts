import { BufferGeometry, FloatType, HalfFloatType, ShaderMaterial, Texture, type Object3D, type WebGLRenderTarget } from 'three';
/** Engine-owned allocations, not total driver VRAM. Include the CPU and GPU geometry copies. */
export function sceneAllocation(scene: Object3D, targets: readonly WebGLRenderTarget[], width: number, height: number) {
  const geometries = new Set<BufferGeometry>(), cpuBuffers = new Set<ArrayBufferLike>(), gpuArrays = new Set<ArrayBufferView>(), textures = new Set<Texture>();
  scene.traverse(object => {
    const mesh = object as Object3D & { geometry?: BufferGeometry; material?: object | object[] };
    if (mesh.geometry instanceof BufferGeometry) geometries.add(mesh.geometry);
    for (const material of Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []) {
      for (const value of Object.values(material)) if (value instanceof Texture && !value.isRenderTargetTexture) textures.add(value);
      if (material instanceof ShaderMaterial) for (const uniform of Object.values(material.uniforms)) {
        if (uniform.value instanceof Texture && !uniform.value.isRenderTargetTexture) textures.add(uniform.value);
      }
    }
  });
  for (const geometry of geometries) {
    for (const attribute of [...Object.values(geometry.attributes), ...(geometry.index ? [geometry.index] : [])]) {
      if ('array' in attribute && attribute.array) { cpuBuffers.add(attribute.array.buffer); gpuArrays.add(attribute.array); }
    }
  }
  const cpuGeometryBytes = [...cpuBuffers].reduce((sum, buffer) => sum + buffer.byteLength, 0);
  const gpuGeometryBytes = [...gpuArrays].reduce((sum, array) => sum + array.byteLength, 0);
  const renderTargetBytes = [...new Set(targets)].reduce((sum, target) => {
    const colorBytes = target.texture.type === FloatType ? 16 : target.texture.type === HalfFloatType ? 8 : 4;
    return sum + target.width * target.height * (colorBytes + (target.depthBuffer ? 4 : 0) + (target.stencilBuffer ? 1 : 0)) * Math.max(1, target.samples);
  }, 0);
  const backBufferBytes = width * height * 8;
  const imageBytes = [...textures].reduce((sum, texture) => { const image = texture.image as { width?: number; height?: number } | undefined; return sum + (image?.width ?? 0) * (image?.height ?? 0) * 4 * (texture.generateMipmaps ? 1 + 4 / 3 : 2); }, 0);
  return { cpuGeometryBytes, gpuGeometryBytes, imageBytes, renderTargetBytes, backBufferBytes, estimatedEngineBytes: cpuGeometryBytes + gpuGeometryBytes + imageBytes + renderTargetBytes + backBufferBytes };
}
