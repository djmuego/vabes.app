import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { imageCoreFragment, IMAGE_CORE_TUNING, IMAGE_CORE_VERTEX, type ImageCoreTuning } from './image-core-shader';
import { glslFloat } from './scene-tuning';
import { ribbonEmission, ribbonFragment, ribbonVertex } from './ribbon-shaders';

/**
 * GLSL ES has no int -> float promotion, so a bare integer literal in these float-only shaders is a latent compile
 * error. rc38/rc39 shipped exactly that (`SPHERE_CORE_LIFT = 0` interpolated as `...*0*...`): the fragment shader of
 * the photo sphere never linked and the sphere vanished in every state. jsdom cannot compile GLSL, so the source is linted.
 */
const bareIntegers = (source: string): string[] =>
  // array indices (`modelViewMatrix[0]`) are integers by the language and stay allowed
  source.split('\n').map(line => line.replace(/\/\/.*$/, '')).join('\n').match(/(?<![\w.[]|e[+-])\d+(?![\w.\]])/g) ?? [];

const filled = (value: number): ImageCoreTuning => ({
  well: { radius: value, softness: value, depth: value, detailKeep: value, mip: value },
  bodyGain: value, shadowFloor: value, coreLift: value, clip: value, seamSoften: value,
});

describe('shader sources', () => {
  it('writes every number as a float literal (the helper of main\'s hotfix, with a finiteness guard)', () => {
    expect(glslFloat(0)).toBe('0.0');
    expect(glslFloat(1)).toBe('1.0');
    expect(glslFloat(-2)).toBe('-2.0');
    expect(glslFloat(.5)).toBe('0.5');
    expect(glslFloat(1e-7)).toBe('1e-7');
    expect(() => glslFloat(Number.NaN)).toThrow(RangeError);
    expect(() => glslFloat(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it('pastes numbers into the shader templates only through glslFloat (the rule of main\'s hotfix, now for every shader file)', () => {
    for (const file of ['./image-core-shader.ts', './ribbon-shaders.ts']) {
      const source = readFileSync(new URL(file, import.meta.url), 'utf8');
      const pasted = [...source.matchAll(/\$\{([^}]+)\}/g)].map(match => match[1]!.trim());
      expect(pasted.length, file).toBeGreaterThan(4);
      for (const expression of pasted) expect(expression, file).toMatch(/^(glslFloat\(.+\)|WAVE)$/); // WAVE is itself a glslFloat(...) constant
    }
  });

  it('has no bare integer literal in any scene shader as shipped', () => {
    for (const [name, source] of Object.entries({ photoFragment: imageCoreFragment(), photoVertex: IMAGE_CORE_VERTEX, ribbonVertex, ribbonFragment, ribbonEmission })) {
      expect(bareIntegers(source), name).toEqual([]);
    }
  });

  it.each([0, 1, 2, -1, .5, 1e-7])('stays valid GLSL when every tuning number is %s (the rc38 bug: 0)', value => {
    expect(bareIntegers(imageCoreFragment(filled(value)))).toEqual([]);
  });

  it('keeps the rc38 regression visible: a zero lift is written 0.0', () => {
    const source = imageCoreFragment({ ...IMAGE_CORE_TUNING, coreLift: 0 });
    expect(source).toContain('*0.0*');
    expect(source).not.toMatch(/\*0\*/);
  });

  it('the lint itself catches the bug it guards against', () => {
    expect(bareIntegers('c+=vec3(.55,.85,1.)*0*(1.-r);')).toEqual(['0']);
    expect(bareIntegers('float a=1.;float b=.5;vec3 v=vec3(0.);float c=1e-7;float d=2.5;vec3 e=m[0].xyz; // 4 s')).toEqual([]);
  });
});
