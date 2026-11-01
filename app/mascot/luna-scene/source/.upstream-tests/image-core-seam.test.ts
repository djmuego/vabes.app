// B8 (владелец 20.10): «штрихкод» поперёк сферы. Его делало не изображение-подложка, а шейдер: он
// заменял колонку uv.x ∈ [.455, .545] горизонтальной смесью ДВУХ столбцов подложки, то есть растягивал
// два столбца на 90 px. Тест сторожит именно это: в шейдере не должно быть выборок подложки по
// фиксированной координате — любая такая выборка снова размажет пиксели вместо настоящего содержимого.
//
// Проверка по исходнику, а не по кадру: сравнение кадров требует GPU и глаза, а запрет формулируется
// одной строкой. Сам кадр снят отдельно — docs/evidence/sphere-seam/.
// После слияния со scene-fix шейдер живёт в image-core-shader.ts (ImageCore.tsx только подключает его).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { imageCoreFragment } from './image-core-shader';
import { glslFloat, SEAM_SOFTEN, SPHERE_CORE_LIFT } from './scene-tuning';

const source = readFileSync(join(__dirname, 'image-core-shader.ts'), 'utf8');

describe('B8 — шов сферы', () => {
  it('подложка берётся только по собственному uv пикселя, без выборок по фиксированной колонке', () => {
    // texture2D(uMap, vec2(<число>, ...)) — это и есть «взять чужой столбец и растянуть». `\w*` ловит и вариант с явным LOD
    // (texture2DLodEXT): им читается размытая копия, и зеркальная «починка» там снова нарисовала бы шов.
    expect(source).not.toMatch(/texture2D\w*\(\s*uMap\s*,\s*vec2\(\s*[-.\d]/u);
  });

  it('нет ветки, которая подменяет центральную колонку', () => {
    // Единственное упоминание центральной колонки — необязательное смягчение шва; оно выключено (SEAM_SOFTEN = 0).
    const withoutSoftening = source.split('\n').filter(line => !line.includes('seamSoften')).join('\n');
    expect(withoutSoftening).not.toContain('uv.x-.5');
    expect(source.toLowerCase()).not.toContain('float heal');
    expect(SEAM_SOFTEN).toBe(0);
  });
});

// B9 round 2: SPHERE_CORE_LIFT = 0 (architect: a dark centre matters more than a light one).
describe('B9 — тёмный центр', () => {
  it('ноль подставляется в шейдер как float: голый `0` — это int, и vec3 * 0 не компилируется', () => {
    // GLSL ES 1.0 has no int -> float conversion; with the bare number the whole sphere shader fails.
    expect(source).toContain('${glslFloat(tuning.coreLift)}');
    expect(source).not.toContain('${tuning.coreLift}');
    expect(glslFloat(SPHERE_CORE_LIFT)).toBe('0.0');
    expect(imageCoreFragment()).toContain('*0.0*');
  });

  it('текстура — результат скрипта, а не оригинал: файлы различаются, оригинал лежит рядом как вход', () => {
    const dir = join(__dirname, 'assets');
    expect(readFileSync(join(dir, 'core-reference-direct.webp')).equals(readFileSync(join(dir, 'core-reference-original.webp')))).toBe(false);
  });
});
