import type { GroundPath } from '../components/groundCrewMotion';
import type { XY } from './galaxyLayout';

export type StreetBlock = { left: number; right: number; top: number; bottom: number };

export function streetBlock(position: XY, size: { w: number; h: number }): StreetBlock {
  return { left: position.x - 25, right: position.x + size.w + 25, top: position.y - 10, bottom: position.y + size.h + 49 };
}

export function onStreet(point: XY, blocks: readonly StreetBlock[]): boolean {
  return blocks.every(b => point.x <= b.left || point.x >= b.right || point.y <= b.top || point.y >= b.bottom);
}

function openSegment(a: XY, b: XY, blocks: readonly StreetBlock[]): boolean {
  if (a.y === b.y) return blocks.every(r => a.y <= r.top || a.y >= r.bottom || Math.max(a.x, b.x) <= r.left || Math.min(a.x, b.x) >= r.right);
  if (a.x === b.x) return blocks.every(r => a.x <= r.left || a.x >= r.right || Math.max(a.y, b.y) <= r.top || Math.min(a.y, b.y) >= r.bottom);
  return false;
}

function packPath(points: XY[]): GroundPath {
  const distinct = points.filter((p, i) => i === 0 || p.x !== points[i - 1].x || p.y !== points[i - 1].y);
  const compact = distinct.filter((p, i) => {
    const a = distinct[i - 1], b = distinct[i + 1];
    return !a || !b || !((a.x === p.x && p.x === b.x) || (a.y === p.y && p.y === b.y));
  });
  const lengths = compact.slice(1).map((p, i) => Math.abs(p.x - compact[i].x) + Math.abs(p.y - compact[i].y));
  return { points: compact, lengths, distance: lengths.reduce((sum, n) => sum + n, 0) };
}

export function reverseStreet(path: GroundPath): GroundPath {
  return { points: [...path.points].reverse(), lengths: [...path.lengths].reverse(), distance: path.distance };
}

export function routeStreet(from: XY, to: XY, blocks: readonly StreetBlock[], mainY: number, sideX: number): GroundPath | null {
  if (!onStreet(from, blocks) || !onStreet(to, blocks)) return null;
  const preferred = [from, { x: from.x, y: mainY }, { x: sideX, y: mainY }, { x: sideX, y: to.y }, to];
  if (preferred.slice(1).every((point, i) => openSegment(preferred[i], point, blocks))) return packPath(preferred);

  // Re-route around cards dragged into a street using just the relevant edges.
  const xs = [...new Set([from.x, to.x, sideX, ...blocks.flatMap(b => [b.left, b.right])])].sort((a, b) => a - b);
  const ys = [...new Set([from.y, to.y, mainY, ...blocks.flatMap(b => [b.top, b.bottom])])].sort((a, b) => a - b);
  const width = xs.length;
  const start = ys.indexOf(from.y) * width + xs.indexOf(from.x);
  const end = ys.indexOf(to.y) * width + xs.indexOf(to.x);
  const point = (i: number) => ({ x: xs[i % width], y: ys[Math.floor(i / width)] });
  const distance = (a: XY, b: XY) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const parent = new Map<number, number>();
  const cost = new Map([[start, 0]]);
  const frontier = new Map([[start, distance(from, to)]]);
  while (frontier.size) {
    let current = start, lowest = Infinity;
    for (const [index, score] of frontier) if (score < lowest) { current = index; lowest = score; }
    if (current === end) {
      const result = [to];
      for (let index = end; index !== start;) { index = parent.get(index)!; result.push(point(index)); }
      return packPath(result.reverse());
    }
    frontier.delete(current);
    const a = point(current);
    const col = current % width, row = Math.floor(current / width);
    const next = [col > 0 ? current - 1 : -1, col + 1 < width ? current + 1 : -1, row > 0 ? current - width : -1, row + 1 < ys.length ? current + width : -1];
    const prior = parent.has(current) ? point(parent.get(current)!) : null;
    for (const index of next) {
      if (index < 0) continue;
      const b = point(index);
      if (!onStreet(b, blocks) || !openSegment(a, b, blocks)) continue;
      const turn = prior && (prior.x === a.x) !== (a.x === b.x);
      const step = cost.get(current)! + distance(a, b) + (turn ? 7 : 0);
      if (step >= (cost.get(index) ?? Infinity)) continue;
      cost.set(index, step);
      parent.set(index, current);
      frontier.set(index, step + distance(b, to));
    }
  }
  return null;
}
